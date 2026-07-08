import { prisma } from "@/lib/prisma";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { NotFoundError, ValidationError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import { findColegioAccesible } from "@/modules/colegios/access";
import { parseArchivoUso } from "@/modules/uso-modulos/parser";
import { periodoRango, validarFilaUso, type CatalogoUso, type ErrorFila, type FilaValida, type ResultadoFila } from "@/modules/uso-modulos/validacion";

const TX = { timeout: 30_000, maxWait: 8_000 } as const;
type Restrict = { restrictToAsesorProfileId?: string };
type Fuente = "MANUAL" | "EXCEL" | "CSV" | "INTEGRACION";

function fechaParam(s?: string): Date | undefined {
  if (!s) return undefined;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export async function getConfigUso(db: PrismaClient = prisma) {
  const existente = await db.configuracionUsoModulo.findUnique({ where: { code: "DEFAULT" } });
  if (existente) return existente;
  return db.configuracionUsoModulo.create({ data: { code: "DEFAULT" } });
}

/** Catálogo para validar/resolver una importación o registro (códigos estables). */
async function construirCatalogo(db: PrismaClient, periodo?: { anio: number; mes: number }): Promise<CatalogoUso> {
  const [colegios, modulos] = await Promise.all([
    db.colegio.findMany({ where: { deletedAt: null, codigo: { not: null } }, select: { id: true, codigo: true } }),
    db.moduloDiagnostico.findMany({ where: { deletedAt: null, activo: true }, select: { id: true, code: true, nombre: true } }),
  ]);
  return {
    colegios: new Map(colegios.filter((c) => c.codigo).map((c) => [c.codigo as string, c.id])),
    modulos: new Map(modulos.map((m) => [m.code, { id: m.id, nombre: m.nombre }])),
    periodoEsperado: periodo,
  };
}

/** Upsert idempotente por identidad colegio+módulo+periodo. Audita valor anterior/nuevo. */
async function upsertUsoEnTx(tx: PrismaClient | Prisma.TransactionClient, datos: FilaValida, fuente: Fuente, actorUserId: string | null, importacionId: string | null): Promise<"creado" | "actualizado"> {
  const existente = await tx.usoModuloPeriodo.findFirst({
    where: { colegioId: datos.colegioId, moduloId: datos.moduloId, anio: datos.anio, mes: datos.mes, deletedAt: null },
    select: { id: true, cantidadUso: true, porcentajeUso: true, usuariosActivos: true, totalUsuarios: true, observacion: true, fuente: true },
  });
  const rango = periodoRango(datos.anio, datos.mes);
  const comun = {
    moduloCode: datos.moduloCode, moduloNombre: datos.moduloNombre, cantidadUso: datos.cantidadUso, porcentajeUso: datos.porcentajeUso,
    usuariosActivos: datos.usuariosActivos, totalUsuarios: datos.totalUsuarios, observacion: datos.observacion, fuente,
  };
  if (existente) {
    await tx.usoModuloPeriodo.update({ where: { id: existente.id }, data: { ...comun, actualizadoPorUserId: actorUserId, importacionId } });
    // Auditoría con snapshot COMPLETO (reconstrucción clara de valores anterior/nuevo, M20 #3).
    await recordAudit(tx, {
      actorUserId, action: "UPDATE", entity: "UsoModuloPeriodo", entityId: existente.id,
      before: { cantidadUso: existente.cantidadUso, porcentajeUso: existente.porcentajeUso, usuariosActivos: existente.usuariosActivos, totalUsuarios: existente.totalUsuarios, observacion: existente.observacion, fuente: existente.fuente },
      after: { cantidadUso: datos.cantidadUso, porcentajeUso: datos.porcentajeUso, usuariosActivos: datos.usuariosActivos, totalUsuarios: datos.totalUsuarios, observacion: datos.observacion, fuente, importacionId },
    });
    return "actualizado";
  }
  const creado = await tx.usoModuloPeriodo.create({
    data: { colegioId: datos.colegioId, moduloId: datos.moduloId, periodoInicio: rango.inicio, periodoFin: rango.fin, anio: datos.anio, mes: datos.mes, ...comun, importacionId, creadoPorUserId: actorUserId },
    select: { id: true },
  });
  await recordAudit(tx, { actorUserId, action: "INSERT", entity: "UsoModuloPeriodo", entityId: creado.id, after: { colegioId: datos.colegioId, moduloId: datos.moduloId, anio: datos.anio, mes: datos.mes, cantidadUso: datos.cantidadUso } });
  return "creado";
}

export type RegistroUsoInput = { colegioId: string; moduloId: string; anio: number; mes: number; cantidadUso: number; porcentajeUso: number | null; usuariosActivos: number | null; totalUsuarios: number | null; observacion: string | null };

/** Registro/actualización individual (idempotente). No auth. */
export async function registrarUsoCore(client: PrismaClient, input: RegistroUsoInput & { actorUserId: string | null; fuente?: Fuente } & Restrict): Promise<{ accion: "creado" | "actualizado" }> {
  const colegio = await findColegioAccesible(input.colegioId, client, { restrictToAsesorProfileId: input.restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe o no es accesible.");
  const modulo = await client.moduloDiagnostico.findFirst({ where: { id: input.moduloId, deletedAt: null }, select: { id: true, code: true, nombre: true } });
  if (!modulo) throw new ValidationError("El módulo no existe.");
  if (input.usuariosActivos !== null && input.totalUsuarios !== null && input.usuariosActivos > input.totalUsuarios) throw new ValidationError("Usuarios activos no puede superar el total de usuarios.");
  const datos: FilaValida = { colegioId: input.colegioId, moduloId: modulo.id, moduloCode: modulo.code, moduloNombre: modulo.nombre, anio: input.anio, mes: input.mes, cantidadUso: input.cantidadUso, porcentajeUso: input.porcentajeUso, usuariosActivos: input.usuariosActivos, totalUsuarios: input.totalUsuarios, observacion: input.observacion };
  try {
    return { accion: await client.$transaction((tx) => upsertUsoEnTx(tx, datos, input.fuente ?? "MANUAL", input.actorUserId, null), TX) };
  } catch (e) {
    // Carrera por el índice único: reintenta como actualización.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { accion: await client.$transaction((tx) => upsertUsoEnTx(tx, datos, input.fuente ?? "MANUAL", input.actorUserId, null), TX) };
    }
    throw e;
  }
}

export type PreviewImport = {
  filasTotales: number;
  validas: number;
  invalidas: number;
  nuevos: number;
  actualizar: number;
  duplicadosArchivo: number;
  resultados: (ResultadoFila & { accion: "CREAR" | "ACTUALIZAR" | "OMITIR" })[];
  errores: ErrorFila[];
};

/** Valida un archivo y produce la vista previa. NO modifica la base. */
async function previewCore(client: PrismaClient, buffer: Buffer, extension: ".csv" | ".xlsx", periodo: { anio: number; mes: number }): Promise<PreviewImport> {
  const config = await getConfigUso(client);
  const filas = await parseArchivoUso(buffer, extension, config.maxBytes, config.maxFilas);
  const catalogo = await construirCatalogo(client, periodo);
  const vistos = new Set<string>();
  const resultados: PreviewImport["resultados"] = [];
  const errores: ErrorFila[] = [];

  // Identidades existentes en BD para el periodo (para marcar crear/actualizar).
  const existentes = new Set(
    (await client.usoModuloPeriodo.findMany({ where: { anio: periodo.anio, mes: periodo.mes, deletedAt: null }, select: { colegioId: true, moduloId: true } })).map((r) => `${r.colegioId}:${r.moduloId}`),
  );

  for (const fila of filas) {
    const res = validarFilaUso(fila, catalogo);
    if (res.estado === "VALIDA" && res.datos) {
      const key = `${res.datos.colegioId}:${res.datos.moduloId}`;
      if (vistos.has(key)) {
        const err: ErrorFila = { fila: res.fila, columna: "codigo_colegio", valor: fila.codigo_colegio ?? null, codigo: "DUPLICADO_ARCHIVO", mensaje: "Colegio+módulo+periodo repetido en el archivo." };
        errores.push(err);
        resultados.push({ ...res, estado: "INVALIDA", datos: null, errores: [err], accion: "OMITIR" });
        continue;
      }
      vistos.add(key);
      const accion = existentes.has(key) ? "ACTUALIZAR" : "CREAR";
      resultados.push({ ...res, accion });
    } else {
      errores.push(...res.errores);
      resultados.push({ ...res, accion: "OMITIR" });
    }
  }
  const validas = resultados.filter((r) => r.estado === "VALIDA").length;
  return {
    filasTotales: filas.length, validas, invalidas: filas.length - validas,
    nuevos: resultados.filter((r) => r.accion === "CREAR").length,
    actualizar: resultados.filter((r) => r.accion === "ACTUALIZAR").length,
    duplicadosArchivo: errores.filter((e) => e.codigo === "DUPLICADO_ARCHIVO").length,
    resultados, errores,
  };
}

/** Aplica una importación (parcial o todo-o-nada). Transaccional e idempotente. */
async function aplicarCore(client: PrismaClient, buffer: Buffer, extension: ".csv" | ".xlsx", periodo: { anio: number; mes: number }, modo: "PARCIAL" | "TODO_O_NADA", archivoNombre: string, actorUserId: string | null): Promise<{ importacionId: string; estado: string; creados: number; actualizados: number; invalidas: number }> {
  const preview = await previewCore(client, buffer, extension, periodo);
  const fuente: Fuente = extension === ".xlsx" ? "EXCEL" : "CSV";
  const validas = preview.resultados.filter((r) => r.estado === "VALIDA" && r.datos);

  return client.$transaction(async (tx) => {
    const abortarTodo = modo === "TODO_O_NADA" && preview.invalidas > 0;
    const estadoFinal = abortarTodo ? "FALLIDA" : preview.invalidas > 0 ? "COMPLETADA_CON_ERRORES" : "COMPLETADA";
    let creados = 0, actualizados = 0;
    const lote = await tx.importacionUsoModulo.create({
      data: { archivoNombre, tipoArchivo: extension.slice(1), modo, anio: periodo.anio, mes: periodo.mes, filasTotales: preview.filasTotales, filasValidas: preview.validas, filasInvalidas: preview.invalidas, estado: "PROCESANDO", creadoPorUserId: actorUserId },
      select: { id: true },
    });
    if (!abortarTodo) {
      for (const r of validas) {
        const accion = await upsertUsoEnTx(tx, r.datos as FilaValida, fuente, actorUserId, lote.id);
        if (accion === "creado") creados++; else actualizados++;
      }
    }
    if (preview.errores.length > 0) {
      await tx.importacionUsoError.createMany({ data: preview.errores.map((e) => ({ importacionId: lote.id, fila: e.fila, columna: e.columna, valor: e.valor, codigo: e.codigo, mensaje: e.mensaje })) });
    }
    await tx.importacionUsoModulo.update({ where: { id: lote.id }, data: { estado: estadoFinal, creados, actualizados, omitidos: abortarTodo ? preview.validas : preview.invalidas, resumen: { creados, actualizados, invalidas: preview.invalidas, modo } } });
    await recordAudit(tx, { actorUserId, action: "INSERT", entity: "ImportacionUsoModulo", entityId: lote.id, after: { estado: estadoFinal, creados, actualizados } });
    return { importacionId: lote.id, estado: estadoFinal, creados, actualizados, invalidas: preview.invalidas };
  }, TX);
}

// ===================== Wrappers públicos =====================

async function restriccionDe(actor: CurrentUser): Promise<string | undefined> {
  const r = await resolverRestriccionAsesor(actor);
  if (r === "none") throw new NotFoundError("El recurso no existe.");
  return r;
}

export type UsoListItem = {
  id: string; colegioNombre: string; moduloNombre: string; anio: number; mes: number; cantidadUso: number;
  porcentajeUso: number | null; usuariosActivos: number | null; fuente: string; updatedAt: Date;
  anterior: number | null; variacion: number | null; direccion: "sube" | "baja" | "igual" | "sin_comparable";
};
export type UsoFiltros = { colegioId?: string; moduloId?: string; anio?: number; mes?: number; fuente?: string; page?: number };

const USO_PAGE = 20;

/** Colegios visibles para el actor (jefatura global; asesor: sus colegios asignados). */
async function colegiosVisibles(restrict?: string): Promise<string[] | null> {
  if (!restrict) return null; // global
  const asg = await prisma.asignacionColegio.findMany({ where: { activo: true, deletedAt: null, asesorProfileId: restrict }, select: { colegioId: true } });
  return asg.map((a) => a.colegioId);
}

export async function listUsoModulos(filtros: UsoFiltros = {}): Promise<{ items: UsoListItem[]; total: number; page: number; totalPages: number }> {
  const actor = await requirePermission("uso_modulos.ver");
  const restrict = await restriccionDe(actor);
  const ids = await colegiosVisibles(restrict);
  const where: Record<string, unknown> = { deletedAt: null, ...(ids ? { colegioId: { in: ids } } : {}) };
  if (filtros.colegioId) where.colegioId = filtros.colegioId;
  if (filtros.moduloId) where.moduloId = filtros.moduloId;
  if (filtros.anio) where.anio = filtros.anio;
  if (filtros.mes) where.mes = filtros.mes;
  if (filtros.fuente) where.fuente = filtros.fuente;
  const page = Math.max(1, Math.floor(filtros.page ?? 1));
  const [rows, total] = await Promise.all([
    prisma.usoModuloPeriodo.findMany({ where, orderBy: [{ anio: "desc" }, { mes: "desc" }, { cantidadUso: "desc" }], skip: (page - 1) * USO_PAGE, take: USO_PAGE, select: { id: true, colegioId: true, moduloId: true, moduloNombre: true, anio: true, mes: true, cantidadUso: true, porcentajeUso: true, usuariosActivos: true, fuente: true, updatedAt: true } }),
    prisma.usoModuloPeriodo.count({ where }),
  ]);
  // Tendencia: cantidad del mes anterior por (colegio,módulo).
  const claves = rows.map((r) => ({ colegioId: r.colegioId, moduloId: r.moduloId, ...mesAnteriorDe(r.anio, r.mes) }));
  const anteriores = claves.length
    ? await prisma.usoModuloPeriodo.findMany({ where: { deletedAt: null, OR: claves.map((k) => ({ colegioId: k.colegioId, moduloId: k.moduloId, anio: k.anio, mes: k.mes })) }, select: { colegioId: true, moduloId: true, anio: true, mes: true, cantidadUso: true } })
    : [];
  const prevMap = new Map(anteriores.map((a) => [`${a.colegioId}:${a.moduloId}:${a.anio}:${a.mes}`, a.cantidadUso]));
  const colNombres = await nombresColegiosUso(rows.map((r) => r.colegioId));
  return {
    items: rows.map((r) => {
      const prev = mesAnteriorDe(r.anio, r.mes);
      const anterior = prevMap.get(`${r.colegioId}:${r.moduloId}:${prev.anio}:${prev.mes}`) ?? null;
      const variacion = anterior !== null && anterior !== 0 ? Math.round(((r.cantidadUso - anterior) / anterior) * 1000) / 10 : null;
      const direccion: UsoListItem["direccion"] = anterior === null ? "sin_comparable" : r.cantidadUso > anterior ? "sube" : r.cantidadUso < anterior ? "baja" : "igual";
      return { id: r.id, colegioNombre: colNombres.get(r.colegioId) ?? "—", moduloNombre: r.moduloNombre, anio: r.anio, mes: r.mes, cantidadUso: r.cantidadUso, porcentajeUso: r.porcentajeUso, usuariosActivos: r.usuariosActivos, fuente: r.fuente, updatedAt: r.updatedAt, anterior, variacion, direccion };
    }),
    total, page, totalPages: Math.max(1, Math.ceil(total / USO_PAGE)),
  };
}

function mesAnteriorDe(anio: number, mes: number): { anio: number; mes: number } {
  return mes === 1 ? { anio: anio - 1, mes: 12 } : { anio, mes: mes - 1 };
}

/** Registros filtrados (respetando alcance) para exportación CSV. Cap defensivo. */
export async function getRegistrosExport(filtros: UsoFiltros): Promise<{ headers: string[]; filas: (string | number | null)[][] }> {
  const actor = await requirePermission("uso_modulos.ver");
  const restrict = await restriccionDe(actor);
  const ids = await colegiosVisibles(restrict);
  const where: Record<string, unknown> = { deletedAt: null, ...(ids ? { colegioId: { in: ids } } : {}) };
  if (filtros.colegioId) where.colegioId = filtros.colegioId;
  if (filtros.moduloId) where.moduloId = filtros.moduloId;
  if (filtros.anio) where.anio = filtros.anio;
  if (filtros.mes) where.mes = filtros.mes;
  if (filtros.fuente) where.fuente = filtros.fuente;
  const rows = await prisma.usoModuloPeriodo.findMany({ where, orderBy: [{ anio: "desc" }, { mes: "desc" }], take: 5000, select: { colegioId: true, moduloCode: true, moduloNombre: true, anio: true, mes: true, cantidadUso: true, porcentajeUso: true, usuariosActivos: true, totalUsuarios: true, fuente: true } });
  const nombres = await nombresColegiosUso(rows.map((r) => r.colegioId));
  return {
    headers: ["colegio", "codigo_modulo", "modulo", "periodo", "cantidad_uso", "porcentaje_uso", "usuarios_activos", "total_usuarios", "fuente"],
    filas: rows.map((r) => [nombres.get(r.colegioId) ?? "—", r.moduloCode, r.moduloNombre, `${r.anio}-${String(r.mes).padStart(2, "0")}`, r.cantidadUso, r.porcentajeUso, r.usuariosActivos, r.totalUsuarios, r.fuente]),
  };
}
async function nombresColegiosUso(ids: string[]): Promise<Map<string, string>> {
  const u = [...new Set(ids)];
  if (u.length === 0) return new Map();
  return new Map((await prisma.colegio.findMany({ where: { id: { in: u } }, select: { id: true, nombre: true } })).map((c) => [c.id, c.nombre]));
}

/** Colegios del actor + módulos activos (para formularios/filtros). */
export async function getOpcionesUso(): Promise<{ colegios: { id: string; nombre: string }[]; modulos: { id: string; nombre: string; code: string }[] }> {
  const actor = await requirePermission("uso_modulos.ver");
  const restrict = await restriccionDe(actor);
  const ids = await colegiosVisibles(restrict);
  const [colegios, modulos] = await Promise.all([
    prisma.colegio.findMany({ where: { deletedAt: null, activo: true, ...(ids ? { id: { in: ids } } : {}) }, select: { id: true, nombre: true }, orderBy: { nombre: "asc" }, take: 500 }),
    prisma.moduloDiagnostico.findMany({ where: { deletedAt: null, activo: true }, select: { id: true, nombre: true, code: true }, orderBy: { orden: "asc" } }),
  ]);
  return { colegios, modulos };
}

export async function registrarUso(input: RegistroUsoInput): Promise<{ accion: "creado" | "actualizado" }> {
  const actor = await requirePermission("uso_modulos.registrar");
  return registrarUsoCore(prisma, { ...input, actorUserId: actor.id, restrictToAsesorProfileId: await restriccionDe(actor) });
}

export async function previewImportacion(buffer: Buffer, extension: ".csv" | ".xlsx", periodo: { anio: number; mes: number }): Promise<PreviewImport> {
  await requirePermission("uso_modulos.importar");
  return previewCore(prisma, buffer, extension, periodo);
}

export async function aplicarImportacion(buffer: Buffer, extension: ".csv" | ".xlsx", periodo: { anio: number; mes: number }, modo: "PARCIAL" | "TODO_O_NADA", archivoNombre: string) {
  const actor = await requirePermission("uso_modulos.importar");
  return aplicarCore(prisma, buffer, extension, periodo, modo, archivoNombre, actor.id);
}

// ===================== Historial de importaciones =====================

export type ImportacionFiltros = { anio?: number; mes?: number; estado?: string; tipoArchivo?: string; modo?: string; creadoPorUserId?: string; conErrores?: "si" | "no"; desde?: string; hasta?: string; page?: number };
export type ImportacionListItem = { id: string; archivoNombre: string; tipoArchivo: string; modo: string; anio: number; mes: number; estado: string; filasTotales: number; filasValidas: number; filasInvalidas: number; creados: number; actualizados: number; omitidos: number; creadoPorNombre: string | null; createdAt: Date };

export async function listImportaciones(f: ImportacionFiltros = {}): Promise<{ items: ImportacionListItem[]; total: number; page: number; totalPages: number }> {
  await requirePermission("uso_modulos.importar"); // gestión de lotes = jefatura/soporte (global)
  const where: Record<string, unknown> = {};
  if (f.anio) where.anio = f.anio;
  if (f.mes) where.mes = f.mes;
  if (f.estado) where.estado = f.estado;
  if (f.tipoArchivo) where.tipoArchivo = f.tipoArchivo;
  if (f.modo) where.modo = f.modo;
  if (f.creadoPorUserId) where.creadoPorUserId = f.creadoPorUserId;
  if (f.conErrores === "si") where.filasInvalidas = { gt: 0 };
  if (f.conErrores === "no") where.filasInvalidas = 0;
  const desde = fechaParam(f.desde), hasta = fechaParam(f.hasta);
  if (desde || hasta) where.createdAt = { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) };
  const page = Math.max(1, Math.floor(f.page ?? 1));
  const [rows, total] = await Promise.all([
    prisma.importacionUsoModulo.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * USO_PAGE, take: USO_PAGE }),
    prisma.importacionUsoModulo.count({ where }),
  ]);
  const ids = [...new Set(rows.map((r) => r.creadoPorUserId).filter((x): x is string => Boolean(x)))];
  const nombres = ids.length ? new Map((await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((u) => [u.id, u.name])) : new Map<string, string>();
  return {
    items: rows.map((r) => ({ id: r.id, archivoNombre: r.archivoNombre, tipoArchivo: r.tipoArchivo, modo: r.modo, anio: r.anio, mes: r.mes, estado: r.estado, filasTotales: r.filasTotales, filasValidas: r.filasValidas, filasInvalidas: r.filasInvalidas, creados: r.creados, actualizados: r.actualizados, omitidos: r.omitidos, creadoPorNombre: r.creadoPorUserId ? (nombres.get(r.creadoPorUserId) ?? null) : null, createdAt: r.createdAt })),
    total, page, totalPages: Math.max(1, Math.ceil(total / USO_PAGE)),
  };
}

export async function getImportacionDetalle(id: string) {
  await requirePermission("uso_modulos.importar");
  const lote = await prisma.importacionUsoModulo.findUnique({ where: { id } });
  if (!lote) throw new NotFoundError("La importación no existe.");
  const errores = await prisma.importacionUsoError.findMany({ where: { importacionId: id }, orderBy: { fila: "asc" }, take: 1000 });
  const creadoPorNombre = lote.creadoPorUserId ? (await prisma.user.findUnique({ where: { id: lote.creadoPorUserId }, select: { name: true } }))?.name ?? null : null;
  return { lote, errores, creadoPorNombre };
}

/** Errores de un lote (para exportación). Requiere permiso de importación. */
export async function getErroresLote(id: string): Promise<{ fila: number; columna: string | null; valor: string | null; codigo: string; mensaje: string }[]> {
  await requirePermission("uso_modulos.importar");
  const lote = await prisma.importacionUsoModulo.findUnique({ where: { id }, select: { id: true } });
  if (!lote) throw new NotFoundError("La importación no existe.");
  return prisma.importacionUsoError.findMany({ where: { importacionId: id }, orderBy: { fila: "asc" }, select: { fila: true, columna: true, valor: true, codigo: true, mensaje: true } });
}

// ===================== Historial de un registro de uso =====================

export type CambioUso = { id: string; tipo: string; usuarioNombre: string | null; fecha: Date; antes: Record<string, unknown> | null; despues: Record<string, unknown> | null };

export async function getHistorialRegistro(id: string) {
  const actor = await requirePermission("uso_modulos.ver");
  const restrict = await restriccionDe(actor);
  const row = await prisma.usoModuloPeriodo.findFirst({ where: { id, deletedAt: null } });
  if (!row) throw new NotFoundError("El registro de uso no existe.");
  if (!(await findColegioAccesible(row.colegioId, prisma, { restrictToAsesorProfileId: restrict }))) throw new NotFoundError("El registro de uso no existe.");
  const colegioNombre = (await prisma.colegio.findUnique({ where: { id: row.colegioId }, select: { nombre: true } }))?.nombre ?? "—";
  const logs = await prisma.auditLog.findMany({ where: { entity: "UsoModuloPeriodo", entityId: id }, orderBy: { createdAt: "asc" }, select: { id: true, action: true, actorUserId: true, beforeJson: true, afterJson: true, createdAt: true } });
  const uids = [...new Set([...logs.map((l) => l.actorUserId), row.creadoPorUserId, row.actualizadoPorUserId].filter((x): x is string => Boolean(x)))];
  const nombres = uids.length ? new Map((await prisma.user.findMany({ where: { id: { in: uids } }, select: { id: true, name: true } })).map((u) => [u.id, u.name])) : new Map<string, string>();
  const cambios: CambioUso[] = logs.map((l) => ({ id: l.id, tipo: l.action === "INSERT" ? "Creación" : "Actualización", usuarioNombre: l.actorUserId ? (nombres.get(l.actorUserId) ?? null) : null, fecha: l.createdAt, antes: l.beforeJson as Record<string, unknown> | null, despues: l.afterJson as Record<string, unknown> | null }));
  return { row, colegioNombre, creadorNombre: row.creadoPorUserId ? (nombres.get(row.creadoPorUserId) ?? null) : null, actualizadorNombre: row.actualizadoPorUserId ? (nombres.get(row.actualizadoPorUserId) ?? null) : null, cambios };
}

// ===================== Configuración =====================

export type ConfigUsoInput = { umbralBajoUso: number; porcentajeMinAdopcion: number; variacionIncremento: number; variacionReduccion: number; maxBytes: number; maxFilas: number };

export async function getConfiguracionUso() {
  await requirePermission("uso_modulos.ver");
  return getConfigUso(prisma);
}

export async function actualizarConfiguracionUso(input: ConfigUsoInput): Promise<void> {
  const actor = await requirePermission("uso_modulos.configurar");
  const r = (n: number, min: number, max: number) => Number.isFinite(n) && n >= min && n <= max;
  if (!r(input.umbralBajoUso, 0, 1_000_000) || !r(input.porcentajeMinAdopcion, 0, 100) || !r(input.variacionIncremento, 0, 1000) || !r(input.variacionReduccion, 0, 1000) || !r(input.maxBytes, 1024, 52_428_800) || !r(input.maxFilas, 1, 100_000)) {
    throw new ValidationError("Valores de configuración fuera de rango.");
  }
  const actual = await getConfigUso(prisma);
  await prisma.$transaction(async (tx) => {
    await tx.configuracionUsoModulo.update({ where: { code: "DEFAULT" }, data: { ...input } });
    await recordAudit(tx, {
      actorUserId: actor.id, action: "UPDATE", entity: "ConfiguracionUsoModulo", entityId: actual.id,
      before: { umbralBajoUso: actual.umbralBajoUso, porcentajeMinAdopcion: actual.porcentajeMinAdopcion, variacionIncremento: actual.variacionIncremento, variacionReduccion: actual.variacionReduccion, maxBytes: actual.maxBytes, maxFilas: actual.maxFilas },
      after: { ...input },
    });
  }, TX);
}
