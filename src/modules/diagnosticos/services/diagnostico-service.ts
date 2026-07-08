import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/generated/prisma/client";
import type { DbClient } from "@/lib/db";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { resolverRestriccionAsesor } from "@/modules/asesores/isolation";
import {
  calcularResultado,
  nivelParaPorcentaje,
  valorMaximoEscala,
  validarRangos,
  type EscalaItem,
  type RangoItem,
} from "@/modules/diagnosticos/calculo";
import { compararDiagnostico } from "@/modules/diagnosticos/comparacion";
import { construirHistorial, type HistorialItem } from "@/modules/diagnosticos/historial";
import {
  getEscalaActiva,
  getModulosConCriteriosActivos,
  getRangosActivos,
} from "@/modules/configuracion/repositories/diagnostico-config-repository";
import * as repo from "@/modules/diagnosticos/repositories/diagnostico-repository";
import { generarPlanEnTx } from "@/modules/recuperacion/services/plan-service";
import type { RespuestasInput } from "@/modules/diagnosticos/schemas/diagnostico-schema";
import type { DiagnosticoDetail, DiagnosticoListItem } from "@/modules/diagnosticos/types";

const TX_OPTS = { timeout: 10_000, maxWait: 5_000 } as const;

type Restrict = { restrictToAsesorProfileId?: string };

// ===================== Núcleos transaccionales (parametrizados por cliente) =====================

/**
 * Crea un borrador congelando la configuración vigente (escala, módulos/criterios
 * activos, orden y pesos). Aplica aislamiento si se pasa `restrictToAsesorProfileId`.
 * No realiza autorización (la hace el wrapper público).
 */
export async function crearBorradorCore(
  client: PrismaClient,
  input: { colegioId: string; creadoPorUserId: string | null } & Restrict,
): Promise<{ id: string }> {
  const colegio = await repo.findColegioAccesible(input.colegioId, client, {
    restrictToAsesorProfileId: input.restrictToAsesorProfileId,
  });
  if (!colegio) throw new NotFoundError("El colegio no existe.");

  const escala = await getEscalaActiva(client);
  if (escala.length === 0) {
    throw new ValidationError("No hay calificaciones activas configuradas. Configura la escala antes de iniciar.");
  }
  const valorMax = valorMaximoEscala(escala);
  if (valorMax <= 0) throw new ValidationError("La escala activa no tiene un valor máximo positivo.");

  const modulos = await getModulosConCriteriosActivos(client);
  if (modulos.length === 0) throw new ValidationError("No hay módulos activos configurados.");
  const sinCriterios = modulos.filter((m) => m.criterios.length === 0).map((m) => m.nombre);
  if (sinCriterios.length > 0) {
    throw new ValidationError(`Hay módulos activos sin criterios: ${sinCriterios.join(", ")}. Configúralos antes de iniciar.`);
  }

  const existing = await repo.findExistingDraft(input.colegioId, client);
  if (existing) {
    throw new ConflictError("Ya existe un diagnóstico en borrador para este colegio. Finalízalo o continúa con él.");
  }

  // PRECARGA: el nuevo borrador parte del último diagnóstico FINALIZADO (no vacío, no todo C).
  // Si existe estado vigente (evolución por inducciones) se usa como valor SUGERIDO; el anterior
  // permanece intacto. Criterio activo NUEVO (sin base) → SIN_EVALUAR (calificacionCode null).
  const anterior = await repo.findUltimoFinalizado(input.colegioId, client);
  const prevMap = new Map((anterior?.detalles ?? []).map((d) => [d.criterioCode, d.calificacionCode]));
  const vigente = await client.diagnosticoVigente.findUnique({ where: { colegioId: input.colegioId }, select: { detalles: { select: { criterioCode: true, notaVigenteCode: true } } } });
  const vigenteMap = new Map((vigente?.detalles ?? []).map((d) => [d.criterioCode, d.notaVigenteCode]));
  const escalaCodes = new Set(escala.map((e) => e.code));

  let orden = 0;
  const detalles = modulos.flatMap((m) =>
    m.criterios.map((c) => {
      // Sugerido: vigente (evolución) > anterior (diagnóstico base) > SIN_EVALUAR.
      const sugerido = vigenteMap.get(c.code) ?? prevMap.get(c.code) ?? null;
      const calificacionCode = sugerido && escalaCodes.has(sugerido) ? sugerido : null;
      return {
        criterioId: c.id,
        moduloCode: m.code,
        moduloNombre: m.nombre,
        criterioCode: c.code,
        criterioNombre: c.nombre,
        orden: orden++,
        pesoCriterio: c.peso,
        calificacionCode,
      };
    }),
  );

  return client.$transaction(async (tx) => {
    const created = await repo.createDraft(tx, {
      colegioId: input.colegioId,
      creadoPorUserId: input.creadoPorUserId,
      escalaSnapshot: escala,
      valorMaximoEscala: valorMax,
      diagnosticoAnteriorId: anterior?.id ?? null,
      detalles,
    });
    await recordAudit(tx, {
      actorUserId: input.creadoPorUserId,
      action: "INSERT",
      entity: "Diagnostico",
      entityId: created.id,
      after: { colegioId: input.colegioId, estado: "BORRADOR", criterios: detalles.length, baseId: anterior?.id ?? null, precargados: detalles.filter((d) => d.calificacionCode).length },
    });
    return created;
  }, TX_OPTS);
}

/** Guarda respuestas de un borrador validando contra el snapshot congelado. */
export async function guardarRespuestasCore(
  client: PrismaClient,
  input: { id: string; actorUserId: string | null; respuestas: RespuestasInput["respuestas"] },
): Promise<void> {
  const diag = await repo.getById(input.id, client);
  if (!diag) throw new NotFoundError("El diagnóstico no existe.");
  if (diag.estado !== "BORRADOR") throw new ConflictError("Un diagnóstico finalizado no puede editarse.");

  const escalaCodes = new Set(diag.escala.map((e) => e.code));
  const criterioCodes = new Set(diag.detalles.map((d) => d.criterioCode));
  for (const r of input.respuestas) {
    if (!criterioCodes.has(r.criterioCode)) throw new ValidationError("Una de las respuestas no corresponde a este diagnóstico.");
    if (!escalaCodes.has(r.calificacionCode)) throw new ValidationError("Una de las calificaciones no pertenece a la escala del diagnóstico.");
  }

  await client.$transaction(async (tx) => {
    for (const r of input.respuestas) {
      await repo.setRespuesta(tx, input.id, r.criterioCode, r.calificacionCode);
    }
    await recordAudit(tx, {
      actorUserId: input.actorUserId,
      action: "UPDATE",
      entity: "Diagnostico",
      entityId: input.id,
      after: { respuestas: input.respuestas.length },
    });
  }, TX_OPTS);
}

export type FinalizacionResultado = { colegioId: string; planId: string | null; planCreado: boolean; porcentaje: number; nivelCode: string | null; nivelNombre: string | null };

/**
 * Núcleo de finalización DENTRO de una transacción ya abierta (sin abrir otra).
 * Exige todas las respuestas, calcula en servidor, congela rangos/resultado y pasa
 * BORRADOR → FINALIZADO con actualización condicional (solo una operación gana).
 * Reutilizado por `finalizarCore` y por el registro de revisiones CON_CAMBIOS.
 */
export async function finalizarEnTx(
  tx: DbClient,
  input: { id: string; finalizadoPorUserId: string | null },
  rangos: RangoItem[],
): Promise<FinalizacionResultado> {
  const diag = await repo.getForFinalize(input.id, tx);
  if (!diag) throw new NotFoundError("El diagnóstico no existe.");
  if (diag.estado !== "BORRADOR") throw new ConflictError("El diagnóstico ya fue finalizado.");
  const sinResponder = diag.detalles.filter((d) => d.calificacionCode === null);
  if (sinResponder.length > 0) {
    throw new ValidationError(`Faltan ${sinResponder.length} criterio(s) por responder antes de finalizar.`);
  }

  const escala = (diag.escalaSnapshot as unknown as EscalaItem[]) ?? [];
  const porCode = new Map(escala.map((e) => [e.code, e]));
  const valorMax = diag.valorMaximoEscala;

  const detallesCalc = diag.detalles.map((d) => {
    const cal = porCode.get(d.calificacionCode as string);
    if (!cal) throw new ConflictError("La calificación seleccionada ya no existe en la escala del diagnóstico.");
    return { detalleId: d.id, etiqueta: cal.etiqueta, valor: cal.valor, pesoCriterio: d.pesoCriterio };
  });

  const calculo = calcularResultado(
    detallesCalc.map((d) => ({ pesoCriterio: d.pesoCriterio, valorCalificacion: d.valor })),
    valorMax,
  );
  const nivel = nivelParaPorcentaje(calculo.porcentaje, rangos);

  const count = await repo.finalizeConditional(tx, input.id, {
    finalizadoPorUserId: input.finalizadoPorUserId,
    puntajeObtenido: calculo.puntajeObtenido,
    puntajeMaximo: calculo.puntajeMaximo,
    porcentaje: calculo.porcentaje,
    nivelCode: nivel?.code ?? null,
    nivelNombre: nivel?.nombre ?? null,
    rangosSnapshot: rangos,
  });
  if (count === 0) throw new ConflictError("El diagnóstico ya fue finalizado por otra operación.");

  for (let i = 0; i < detallesCalc.length; i++) {
    const d = detallesCalc[i];
    await repo.snapshotDetalle(tx, d.detalleId, {
      calificacionEtiqueta: d.etiqueta,
      valorCalificacion: d.valor,
      aporte: calculo.aportes[i],
    });
  }

  await recordAudit(tx, {
    actorUserId: input.finalizadoPorUserId,
    action: "UPDATE",
    entity: "Diagnostico",
    entityId: input.id,
    before: { estado: "BORRADOR" },
    after: { estado: "FINALIZADO", porcentaje: calculo.porcentaje, nivelCode: nivel?.code ?? null },
  });

  // El plan YA existe (se crea al registrar el colegio). Finalizar NO crea un
  // segundo plan: solo ENLAZA este diagnóstico al plan vigente como seguimiento,
  // sin tocar el progreso. Si por datos antiguos el colegio no tuviera plan, se crea.
  const r = await generarPlanEnTx(tx, {
    colegioId: diag.colegioId,
    diagnosticoId: input.id,
    nivelCode: nivel?.code ?? null,
    actorUserId: input.finalizadoPorUserId,
  });
  return { colegioId: diag.colegioId, planId: r.planId, planCreado: r.creado, porcentaje: calculo.porcentaje, nivelCode: nivel?.code ?? null, nivelNombre: nivel?.nombre ?? null };
}

/** Valida la configuración de rangos de salud y la devuelve (lanza si es inválida). */
export async function obtenerRangosValidados(client: DbClient): Promise<RangoItem[]> {
  const rangos = await getRangosActivos(client);
  const validacionRangos = validarRangos(rangos);
  if (!validacionRangos.ok) {
    throw new ConflictError(`La configuración de rangos de salud es inválida (${validacionRangos.error}). Corrígela antes de finalizar.`);
  }
  return rangos;
}

/**
 * Finaliza un borrador: exige todas las respuestas, calcula en servidor, congela
 * rangos y resultado, y cambia BORRADOR → FINALIZADO mediante actualización
 * condicional (solo una operación concurrente puede ganar).
 */
export async function finalizarCore(
  client: PrismaClient,
  input: { id: string; finalizadoPorUserId: string | null },
): Promise<{ planId: string | null; planCreado: boolean }> {
  const rangos = await obtenerRangosValidados(client);
  return client.$transaction(async (tx) => {
    const r = await finalizarEnTx(tx, input, rangos);
    return { planId: r.planId, planCreado: r.planCreado };
  }, TX_OPTS);
}

// ===================== Wrappers públicos (autorización + aislamiento) =====================

async function resolverRestriccion(actor: CurrentUser): Promise<string | undefined> {
  const restriccion = await resolverRestriccionAsesor(actor);
  if (restriccion === "none") throw new NotFoundError("El recurso no existe.");
  return restriccion;
}

export async function crearBorrador(input: { colegioId: string }): Promise<{ id: string }> {
  const actor = await requirePermission("diagnosticos.crear");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  return crearBorradorCore(prisma, { colegioId: input.colegioId, creadoPorUserId: actor.id, restrictToAsesorProfileId });
}

export async function guardarRespuestas(id: string, input: RespuestasInput): Promise<void> {
  const actor = await requirePermission("diagnosticos.editar");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const diag = await repo.getById(id, prisma, { restrictToAsesorProfileId });
  if (!diag) throw new NotFoundError("El diagnóstico no existe.");
  await guardarRespuestasCore(prisma, { id, actorUserId: actor.id, respuestas: input.respuestas });
}

export async function finalizar(id: string): Promise<{ planId: string | null; planCreado: boolean }> {
  const actor = await requirePermission("diagnosticos.finalizar");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const accesible = await repo.getById(id, prisma, { restrictToAsesorProfileId });
  if (!accesible) throw new NotFoundError("El diagnóstico no existe.");
  return finalizarCore(prisma, { id, finalizadoPorUserId: actor.id });
}

export type ComparacionDiagnostico = {
  tieneAnterior: boolean;
  anterior: { id: string; fecha: Date | null; porcentaje: number | null; nivelNombre: string | null } | null;
  actual: { porcentaje: number | null; nivelNombre: string | null };
  criterios: ReturnType<typeof compararDiagnostico>["criterios"];
  modulos: ReturnType<typeof compararDiagnostico>["modulos"];
  totales: ReturnType<typeof compararDiagnostico>["totales"];
};

/** Comparación del diagnóstico con su base (`diagnosticoAnteriorId`). Respeta aislamiento. */
export async function getComparacionDiagnostico(id: string): Promise<ComparacionDiagnostico> {
  const actor = await requirePermission("diagnosticos.ver");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const diag = await prisma.diagnostico.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, colegioId: true, escalaSnapshot: true, porcentaje: true, nivelNombre: true, diagnosticoAnteriorId: true, detalles: { select: { criterioCode: true, criterioNombre: true, moduloCode: true, moduloNombre: true, calificacionCode: true }, orderBy: { orden: "asc" } } },
  });
  if (!diag) throw new NotFoundError("El diagnóstico no existe.");
  if (!(await repo.findColegioAccesible(diag.colegioId, prisma, { restrictToAsesorProfileId }))) throw new NotFoundError("El diagnóstico no existe.");

  const escala = (diag.escalaSnapshot as unknown as EscalaItem[]) ?? [];
  const valorPorNota = new Map(escala.map((e) => [e.code, e.valor]));
  const anterior = diag.diagnosticoAnteriorId
    ? await prisma.diagnostico.findFirst({ where: { id: diag.diagnosticoAnteriorId, colegioId: diag.colegioId, deletedAt: null }, select: { id: true, finalizadoAt: true, porcentaje: true, nivelNombre: true, detalles: { select: { criterioCode: true, calificacionCode: true } } } })
    : null;
  const anteriorMap = new Map((anterior?.detalles ?? []).map((d) => [d.criterioCode, d.calificacionCode]));
  const comp = compararDiagnostico(diag.detalles, anteriorMap, valorPorNota);
  return {
    tieneAnterior: Boolean(anterior),
    anterior: anterior ? { id: anterior.id, fecha: anterior.finalizadoAt, porcentaje: anterior.porcentaje ? Number(anterior.porcentaje) : null, nivelNombre: anterior.nivelNombre } : null,
    actual: { porcentaje: diag.porcentaje ? Number(diag.porcentaje) : null, nivelNombre: diag.nivelNombre },
    criterios: comp.criterios, modulos: comp.modulos, totales: comp.totales,
  };
}

export async function getDiagnosticoDetail(id: string): Promise<DiagnosticoDetail> {
  const actor = await requirePermission("diagnosticos.ver");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const diag = await repo.getById(id, prisma, { restrictToAsesorProfileId });
  if (!diag) throw new NotFoundError("El diagnóstico no existe.");
  return diag;
}

export async function listDiagnosticosPorColegio(colegioId: string): Promise<DiagnosticoListItem[]> {
  const actor = await requirePermission("diagnosticos.ver");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const colegio = await repo.findColegioAccesible(colegioId, prisma, { restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe.");
  return repo.listByColegio(colegioId);
}

// ===================== Entrada por colegio (pantalla "Diagnóstico de uso") =====================

export type EntradaDiagnostico = {
  colegioId: string;
  colegioNombre: string;
  /** Borrador activo del colegio (si existe, la página lo abre directamente). */
  borradorId: string | null;
  /** Último diagnóstico finalizado (base de la próxima revisión). */
  ultimoFinalizado: { id: string; fecha: Date | null; porcentaje: number | null; nivelCode: string | null; nivelNombre: string | null } | null;
};

/**
 * Datos para la pantalla de entrada de un colegio. NO crea registros: solo lee el
 * borrador activo y el último finalizado. La página decide si continuar el borrador,
 * mostrar el último o permitir una nueva revisión.
 */
export async function getEntradaDiagnostico(colegioId: string): Promise<EntradaDiagnostico> {
  const actor = await requirePermission("diagnosticos.ver");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const colegio = await repo.findColegioAccesible(colegioId, prisma, { restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe.");
  const [borradorId, ultimo] = await Promise.all([
    repo.findActiveDraftId(colegioId, prisma, { restrictToAsesorProfileId }),
    repo.findUltimoFinalizadoResumen(colegioId, prisma),
  ]);
  return {
    colegioId: colegio.id,
    colegioNombre: colegio.nombre,
    borradorId,
    ultimoFinalizado: ultimo
      ? { id: ultimo.id, fecha: ultimo.finalizadoAt, porcentaje: ultimo.porcentaje !== null ? Number(ultimo.porcentaje) : null, nivelCode: ultimo.nivelCode, nivelNombre: ultimo.nivelNombre }
      : null,
  };
}

// ===================== Contexto de la revisión en curso (editor del borrador) =====================

export type ContextoRevision = {
  tieneBase: boolean;
  baseFecha: Date | null;
  /** Nota de la revisión anterior (base) por criterio. */
  anterior: Record<string, string | null>;
  /** Nota sugerida por recuperación (estado vigente por inducciones) por criterio. */
  sugerido: Record<string, string | null>;
};

/**
 * Para el editor del borrador: nota de la revisión anterior y sugerencia vigente
 * (evolución por inducciones) por criterio. Permite diferenciar en la UI
 * "Última revisión / Sugerencia por recuperación / Valor de esta revisión".
 */
export async function getContextoRevision(id: string): Promise<ContextoRevision> {
  const actor = await requirePermission("diagnosticos.ver");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const diag = await prisma.diagnostico.findFirst({ where: { id, deletedAt: null }, select: { colegioId: true, diagnosticoAnteriorId: true } });
  if (!diag) throw new NotFoundError("El diagnóstico no existe.");
  if (!(await repo.findColegioAccesible(diag.colegioId, prisma, { restrictToAsesorProfileId }))) throw new NotFoundError("El diagnóstico no existe.");

  const [base, vigente] = await Promise.all([
    diag.diagnosticoAnteriorId
      ? prisma.diagnostico.findFirst({ where: { id: diag.diagnosticoAnteriorId, colegioId: diag.colegioId, deletedAt: null }, select: { finalizadoAt: true, detalles: { select: { criterioCode: true, calificacionCode: true } } } })
      : Promise.resolve(null),
    prisma.diagnosticoVigente.findUnique({ where: { colegioId: diag.colegioId }, select: { detalles: { select: { criterioCode: true, notaVigenteCode: true } } } }),
  ]);

  const anterior: Record<string, string | null> = {};
  for (const d of base?.detalles ?? []) anterior[d.criterioCode] = d.calificacionCode;
  const sugerido: Record<string, string | null> = {};
  for (const d of vigente?.detalles ?? []) sugerido[d.criterioCode] = d.notaVigenteCode;
  return { tieneBase: Boolean(base), baseFecha: base?.finalizadoAt ?? null, anterior, sugerido };
}

// ===================== Historial y evolución (lista + serie del gráfico) =====================

export type { HistorialItem };
export type HistorialPunto = { fecha: string; etiqueta: string; porcentaje: number; nivelNombre: string | null };
export type HistorialDiagnostico = {
  colegioId: string;
  colegioNombre: string;
  /** Revisiones más recientes primero (para la tabla). */
  items: HistorialItem[];
  /** Serie cronológica ascendente (para el gráfico de línea). */
  serie: HistorialPunto[];
};

/**
 * Historial de diagnósticos finalizados de un colegio con su evolución. Cada revisión
 * se compara con su base (`diagnosticoAnteriorId`; si falta, con la finalizada previa).
 * El rango de fechas filtra el resultado, no el encadenado de comparación.
 */
export async function getHistorialDiagnosticos(colegioId: string, filtros?: { desde?: Date; hasta?: Date }): Promise<HistorialDiagnostico> {
  const actor = await requirePermission("diagnosticos.ver");
  const restrictToAsesorProfileId = await resolverRestriccion(actor);
  const colegio = await repo.findColegioAccesible(colegioId, prisma, { restrictToAsesorProfileId });
  if (!colegio) throw new NotFoundError("El colegio no existe.");

  const finalizados = await repo.listFinalizadosParaHistorial(colegioId, prisma); // ascendente

  // Autores (relación sin FK: userId como String). Resolución en bloque para evitar N+1.
  const autorIds = [...new Set(finalizados.map((d) => d.finalizadoPorUserId).filter((x): x is string => Boolean(x)))];
  const autores = autorIds.length ? await prisma.user.findMany({ where: { id: { in: autorIds } }, select: { id: true, name: true } }) : [];
  const autorNombre = new Map(autores.map((u) => [u.id, u.name]));

  const items: HistorialItem[] = construirHistorial(
    finalizados.map((d) => ({
      id: d.id,
      finalizadoAt: d.finalizadoAt,
      porcentaje: d.porcentaje !== null ? Number(d.porcentaje) : null,
      nivelCode: d.nivelCode,
      nivelNombre: d.nivelNombre,
      finalizadoPorUserId: d.finalizadoPorUserId,
      diagnosticoAnteriorId: d.diagnosticoAnteriorId,
      escala: ((d.escalaSnapshot as unknown as EscalaItem[]) ?? []).map((e) => ({ code: e.code, valor: e.valor })),
      detalles: d.detalles.map((x) => ({ criterioCode: x.criterioCode, criterioNombre: x.criterioNombre, moduloCode: x.moduloCode, moduloNombre: x.moduloNombre, calificacionCode: x.calificacionCode })),
    })),
    autorNombre,
  );

  const dentro = (f: Date | null): boolean => {
    if (!f) return true;
    if (filtros?.desde && f < filtros.desde) return false;
    if (filtros?.hasta && f > filtros.hasta) return false;
    return true;
  };
  const filtrados = items.filter((it) => dentro(it.fecha));

  const serie: HistorialPunto[] = filtrados
    .filter((it): it is HistorialItem & { fecha: Date; porcentaje: number } => it.fecha !== null && it.porcentaje !== null)
    .map((it) => ({ fecha: it.fecha.toISOString(), etiqueta: it.fecha.toLocaleDateString("es"), porcentaje: it.porcentaje, nivelNombre: it.nivelNombre }));

  return { colegioId: colegio.id, colegioNombre: colegio.nombre, items: [...filtrados].reverse(), serie };
}

// ===================== Opciones de filtro del historial (colegio / asesor) =====================

export async function getDiagnosticoFiltrosOpciones(asesorProfileId?: string): Promise<{ global: boolean; colegios: { id: string; nombre: string }[]; asesores: { id: string; nombre: string }[] }> {
  const actor = await requirePermission("diagnosticos.ver");
  const restrict = await resolverRestriccionAsesor(actor);
  if (restrict === "none") return { global: false, colegios: [], asesores: [] };
  const global = !restrict;
  const colegioWhere = restrict
    ? { asignaciones: { some: { asesorProfileId: restrict, activo: true, deletedAt: null } } }
    : global && asesorProfileId
      ? { asignaciones: { some: { asesorProfileId, activo: true, deletedAt: null } } }
      : {};
  const [colegios, asesoresRaw] = await Promise.all([
    prisma.colegio.findMany({ where: { deletedAt: null, ...colegioWhere }, select: { id: true, nombre: true }, orderBy: { nombre: "asc" }, take: 500 }),
    global
      ? prisma.asesorProfile.findMany({ where: { deletedAt: null, user: { isActive: true, deletedAt: null } }, select: { id: true, user: { select: { name: true } } }, orderBy: { user: { name: "asc" } } })
      : Promise.resolve([]),
  ]);
  return { global, colegios, asesores: asesoresRaw.map((a) => ({ id: a.id, nombre: a.user.name })) };
}
