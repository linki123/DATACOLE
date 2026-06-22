import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { requirePermission } from "@/lib/permissions";
import { ValidationError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { ROLE_ASESOR } from "@/modules/rbac/constants";
import * as colegioRepo from "@/modules/colegios/repositories/colegio-repository";
import * as asesorRepo from "@/modules/asesores/repositories/asesor-repository";
import { listActiveEstados } from "@/modules/configuracion/repositories/estado-repository";
import { crearColegioEnTx } from "@/modules/colegios/services/colegio-service";
import { asignarEnTx } from "@/modules/asignaciones/services/asignacion-service";
import { parseArchivo, type FilaCruda } from "@/modules/importacion/parser";
import { nombreArchivoSeguro } from "@/modules/reportes/generadores/sanitize";
import type {
  AsesorEstado,
  DuplicadoEstrategia,
  FilaPreview,
  ImportacionPreview,
  ImportacionResultado,
  ModoImport,
  ResultadoFila,
} from "@/modules/importacion/types";

// Saneo de cada campo (longitudes y formato). El nombre es lo único obligatorio.
const filaSchema = z.object({
  codigo: z.string().trim().min(1).max(50).optional(),
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(200),
  ciudad: z.string().trim().max(120).optional(),
  distrito: z.string().trim().max(120).optional(),
  telefono: z.string().trim().max(50).optional(),
  email: z.string().trim().toLowerCase().pipe(z.email("Correo inválido.")).optional(),
  url: z.string().trim().url("URL inválida.").optional(),
  observaciones: z.string().trim().max(2000).optional(),
  contacto: z.string().trim().max(200).optional(),
});

function parseActivo(v: string | undefined): boolean {
  if (!v) return true; // por defecto, activo
  return ["si", "sí", "true", "1", "x", "activo", "yes"].includes(v.trim().toLowerCase());
}

export type DatosColegio = {
  codigo?: string;
  nombre: string;
  ciudad?: string;
  distrito?: string;
  telefono?: string;
  email?: string;
  urlInstancia?: string;
  estadoId?: string;
  observaciones?: string;
  contactoPrincipal?: string;
  activo: boolean;
};

type FilaNormalizada = {
  fila: number;
  datos: DatosColegio | null; // null si hay error de validación de campos
  errores: string[];
  advertencias: string[];
  estadoCode: string | null;
  asesorIdentificador: string | null;
};

/** Detecta extensión a partir de un nombre de archivo (no se usa como ruta). */
function extensionDe(filename: string): ".csv" | ".xlsx" {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".csv")) return ".csv";
  if (lower.endsWith(".xlsx")) return ".xlsx";
  throw new ValidationError("Formato no soportado. Use un archivo .csv o .xlsx.");
}

/** Normaliza+valida CAMPOS de cada fila (sin tocar la BD). */
function normalizarFilas(crudas: FilaCruda[]): FilaNormalizada[] {
  return crudas.map((c) => {
    const errores: string[] = [];
    const parsed = filaSchema.safeParse({
      codigo: c.codigo,
      nombre: c.nombre,
      ciudad: c.ciudad,
      distrito: c.distrito,
      telefono: c.telefono,
      email: c.email,
      url: c.url,
      observaciones: c.observaciones,
      contacto: c.contacto,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) errores.push(issue.message);
      return { fila: c._fila, datos: null, errores, advertencias: [], estadoCode: c.estado ?? null, asesorIdentificador: c.asesor ?? null };
    }
    const d = parsed.data;
    const datos: DatosColegio = {
      codigo: d.codigo,
      nombre: d.nombre,
      ciudad: d.ciudad,
      distrito: d.distrito,
      telefono: d.telefono,
      email: d.email,
      urlInstancia: d.url,
      observaciones: d.observaciones,
      contactoPrincipal: d.contacto,
      activo: parseActivo(c.activo),
    };
    return { fila: c._fila, datos, errores: [], advertencias: [], estadoCode: c.estado ?? null, asesorIdentificador: c.asesor ?? null };
  });
}

function clasificarAsesor(
  info: Awaited<ReturnType<typeof asesorRepo.findAsesorParaImport>>,
): { estado: AsesorEstado; profileId: string | null; maxColegios: number | null } {
  if (!info) return { estado: "inexistente", profileId: null, maxColegios: null };
  if (info.userDeleted || !info.isActive) return { estado: "inactivo", profileId: null, maxColegios: null };
  if (info.roleCode !== ROLE_ASESOR) return { estado: "no_asesor", profileId: null, maxColegios: null };
  if (!info.profileId || info.profileDeleted) return { estado: "sin_perfil", profileId: null, maxColegios: null };
  return { estado: "ok", profileId: info.profileId, maxColegios: info.maxColegios };
}

/**
 * Construye la VISTA PREVIA: clasifica cada fila (válida/advertencia/error), su acción
 * (crear/actualizar/omitir) según el `codigo` y la estrategia de duplicados, y resuelve
 * los asesores (existencia, actividad, rol, perfil y límite). NO toca la base.
 */
async function construirPreview(
  crudas: FilaCruda[],
  estrategia: DuplicadoEstrategia,
  db: PrismaClient,
): Promise<{ preview: ImportacionPreview; normalizadas: FilaNormalizada[] }> {
  const normalizadas = normalizarFilas(crudas);

  // Catálogo de estados (code → id) en lote.
  const estados = await listActiveEstados(db);
  const estadoPorCode = new Map(estados.map((e) => [e.code.toUpperCase(), e.id]));

  // Existentes por codigo (en lote).
  const codigos = normalizadas.map((n) => n.datos?.codigo).filter((x): x is string => Boolean(x));
  const existentes = await colegioRepo.findManyByCodigos(db, codigos);

  // Asesores (en lote por identificador único).
  const identificadores = [...new Set(normalizadas.map((n) => n.asesorIdentificador).filter((x): x is string => Boolean(x)))];
  const asesorInfo = new Map<string, Awaited<ReturnType<typeof asesorRepo.findAsesorParaImport>>>();
  for (const ident of identificadores) asesorInfo.set(ident, await asesorRepo.findAsesorParaImport(ident, db));
  // Carga actual por perfil (para el límite).
  const cargaPorPerfil = new Map<string, number>();

  const codigosVistos = new Set<string>();
  const filas: FilaPreview[] = [];
  let asesoresEncontrados = 0;
  let asesoresInexistentes = 0;
  let asesoresSobreLimite = 0;

  for (const n of normalizadas) {
    const mensajes = [...n.errores];
    let accion: FilaPreview["accion"] = "crear";
    let asesorEstado: AsesorEstado | null = null;

    if (!n.datos) {
      filas.push({ fila: n.fila, codigo: null, nombre: "", accion: "error", nivel: "error", mensajes, asesorIdentificador: n.asesorIdentificador, asesorEstado: null });
      continue;
    }

    // Duplicado interno en el archivo (mismo codigo dos veces).
    if (n.datos.codigo) {
      if (codigosVistos.has(n.datos.codigo)) {
        mensajes.push(`Código "${n.datos.codigo}" duplicado dentro del archivo.`);
        accion = "error";
      }
      codigosVistos.add(n.datos.codigo);
    } else {
      mensajes.push("Sin código: no podrá deduplicarse en futuras importaciones.");
    }

    // Estado operativo (advertencia si el code no existe; se importa sin estado).
    if (n.estadoCode) {
      const id = estadoPorCode.get(n.estadoCode.toUpperCase());
      if (id) n.datos.estadoId = id;
      else mensajes.push(`Estado "${n.estadoCode}" no existe; se importará sin estado.`);
    }

    // Duplicado contra la BD (por codigo).
    const existente = accion !== "error" && n.datos.codigo ? existentes.get(n.datos.codigo) : undefined;
    if (existente) {
      if (estrategia === "rechazar") {
        mensajes.push(`Ya existe un colegio con el código "${n.datos.codigo}".`);
        accion = "error";
      } else if (estrategia === "omitir") {
        accion = "omitir";
      } else {
        accion = "actualizar";
      }
    }

    // Asesor: solo se valida/asigna al CREAR. En actualizar/omitir no se cambia la asignación.
    if (n.asesorIdentificador && (accion === "actualizar" || accion === "omitir")) {
      mensajes.push("La asignación de asesor no se modifica en filas existentes (solo se asigna al crear).");
    } else if (accion === "crear" && n.asesorIdentificador) {
      const info = asesorInfo.get(n.asesorIdentificador) ?? null;
      const clasif = clasificarAsesor(info);
      asesorEstado = clasif.estado;
      if (clasif.estado === "ok" && clasif.profileId && clasif.maxColegios != null) {
        // Conteo acumulado dentro del archivo + asignaciones activas reales.
        if (!cargaPorPerfil.has(clasif.profileId)) {
          cargaPorPerfil.set(clasif.profileId, await asesorRepo.countActiveAssignments(clasif.profileId, db));
        }
        const usados = cargaPorPerfil.get(clasif.profileId)!;
        if (usados >= clasif.maxColegios) {
          asesorEstado = "sobre_limite";
          asesoresSobreLimite++;
          mensajes.push(`El asesor "${n.asesorIdentificador}" superaría su máximo de ${clasif.maxColegios} colegios.`);
          accion = "error";
        } else {
          cargaPorPerfil.set(clasif.profileId, usados + 1);
          asesoresEncontrados++;
        }
      } else {
        asesoresInexistentes++;
        mensajes.push(
          clasif.estado === "inexistente" ? `Asesor "${n.asesorIdentificador}" no encontrado.`
            : clasif.estado === "inactivo" ? `Asesor "${n.asesorIdentificador}" inactivo o eliminado.`
            : clasif.estado === "no_asesor" ? `El usuario "${n.asesorIdentificador}" no tiene rol de asesor.`
            : `El asesor "${n.asesorIdentificador}" no tiene un perfil activo.`,
        );
        accion = "error";
      }
    }

    const tieneAdvertencia = mensajes.length > 0 && accion !== "error";
    const nivel: FilaPreview["nivel"] = accion === "error" ? "error" : tieneAdvertencia ? "advertencia" : "valida";
    filas.push({ fila: n.fila, codigo: n.datos.codigo ?? null, nombre: n.datos.nombre, accion, nivel, mensajes, asesorIdentificador: n.asesorIdentificador, asesorEstado });
  }

  const preview: ImportacionPreview = {
    totalFilas: filas.length,
    validas: filas.filter((f) => f.nivel === "valida").length,
    advertencias: filas.filter((f) => f.nivel === "advertencia").length,
    errores: filas.filter((f) => f.nivel === "error").length,
    nuevos: filas.filter((f) => f.accion === "crear").length,
    actualizar: filas.filter((f) => f.accion === "actualizar").length,
    omitir: filas.filter((f) => f.accion === "omitir").length,
    asesoresEncontrados,
    asesoresInexistentes,
    asesoresSobreLimite,
    filas,
  };
  return { preview, normalizadas };
}

// ===================== Wrappers públicos =====================

async function autorizar(): Promise<CurrentUser> {
  return requirePermission("colegios.importar");
}

/** Vista previa: parsea, valida y clasifica. No inserta nada. */
export async function previsualizarImportacion(
  file: { buffer: Buffer; filename: string },
  estrategia: DuplicadoEstrategia,
  db: PrismaClient = prisma,
): Promise<ImportacionPreview> {
  await autorizar();
  const crudas = await parseArchivo(file.buffer, extensionDe(file.filename));
  const { preview } = await construirPreview(crudas, estrategia, db);
  return preview;
}

/** Aplica el cambio de una fila DENTRO de una transacción (crear/actualizar/omitir). */
async function aplicarFila(
  tx: Prisma.TransactionClient,
  n: FilaNormalizada,
  preview: FilaPreview,
  actorUserId: string,
): Promise<{ estado: ResultadoFila["estado"]; mensaje: string; asignacion: boolean; plan: boolean }> {
  if (!n.datos) return { estado: "fallido", mensaje: n.errores.join(" "), asignacion: false, plan: false };

  if (preview.accion === "omitir") {
    return { estado: "omitido", mensaje: "Ya existe (omitido por estrategia).", asignacion: false, plan: false };
  }

  if (preview.accion === "actualizar") {
    const existente = n.datos.codigo ? await colegioRepo.findByCodigo(tx, n.datos.codigo) : null;
    if (!existente) return { estado: "fallido", mensaje: "El colegio a actualizar ya no existe.", asignacion: false, plan: false };
    // Actualiza SOLO campos permitidos. Nunca toca plan/progreso/diagnóstico/asignaciones/histórico.
    await colegioRepo.updateColegio(tx, existente.id, {
      codigo: n.datos.codigo,
      nombre: n.datos.nombre,
      urlInstancia: n.datos.urlInstancia,
      estadoId: n.datos.estadoId,
      contactoPrincipal: n.datos.contactoPrincipal,
      telefono: n.datos.telefono,
      email: n.datos.email,
      ciudad: n.datos.ciudad,
      distrito: n.datos.distrito,
      observaciones: n.datos.observaciones,
    });
    await recordAudit(tx, { actorUserId, action: "UPDATE", entity: "Colegio", entityId: existente.id, after: { importado: true, codigo: n.datos.codigo ?? null } });
    return { estado: "actualizado", mensaje: "Colegio actualizado.", asignacion: false, plan: false };
  }

  // CREAR: colegio + plan (siempre) + asignación (si hay asesor válido).
  const creado = await crearColegioEnTx(tx, {
    data: {
      codigo: n.datos.codigo,
      nombre: n.datos.nombre,
      urlInstancia: n.datos.urlInstancia,
      estadoId: n.datos.estadoId,
      contactoPrincipal: n.datos.contactoPrincipal,
      telefono: n.datos.telefono,
      email: n.datos.email,
      ciudad: n.datos.ciudad,
      distrito: n.datos.distrito,
      observaciones: n.datos.observaciones,
    },
    actorUserId,
  });
  let asignacion = false;
  if (n.asesorIdentificador) {
    const info = await asesorRepo.findAsesorParaImport(n.asesorIdentificador, tx);
    const clasif = clasificarAsesor(info);
    if (clasif.estado === "ok" && clasif.profileId) {
      await asignarEnTx(tx, { asesorProfileId: clasif.profileId, colegioId: creado.id, actorUserId });
      asignacion = true;
    }
  }
  return { estado: "creado", mensaje: asignacion ? "Colegio creado y asignado." : "Colegio creado.", asignacion, plan: true };
}

/**
 * Ejecuta la importación. `parcial`: cada fila en su propia transacción (una fila
 * inválida no deja datos parciales y no detiene a las demás). `todo_o_nada`: todas
 * las filas en UNA transacción (si una falla, se revierte todo). Audita el resumen.
 */
export async function importarColegios(
  file: { buffer: Buffer; filename: string },
  opts: { estrategia: DuplicadoEstrategia; modo: ModoImport },
  db: PrismaClient = prisma,
): Promise<ImportacionResultado> {
  const actor = await autorizar();
  const crudas = await parseArchivo(file.buffer, extensionDe(file.filename));
  const { preview, normalizadas } = await construirPreview(crudas, opts.estrategia, db);
  const porFila = new Map(preview.filas.map((f) => [f.fila, f]));

  const filasResultado: ResultadoFila[] = [];
  let creados = 0, actualizados = 0, omitidos = 0, fallidos = 0, asignacionesCreadas = 0, planesCreados = 0;

  const procesar = (estado: ResultadoFila["estado"]) => {
    if (estado === "creado") creados++;
    else if (estado === "actualizado") actualizados++;
    else if (estado === "omitido") omitidos++;
    else fallidos++;
  };

  if (opts.modo === "todo_o_nada") {
    // Si alguna fila no es aplicable (error de validación/duplicado/asesor), no se importa nada.
    const conError = preview.filas.find((f) => f.accion === "error");
    if (conError) {
      throw new ValidationError(`Modo "todo o nada": la fila ${conError.fila} tiene errores. No se importó ninguna fila.`);
    }
    await db.$transaction(async (tx) => {
      for (const n of normalizadas) {
        const p = porFila.get(n.fila)!;
        if (p.accion === "error") continue;
        const r = await aplicarFila(tx, n, p, actor.id);
        if (r.estado === "fallido") throw new ValidationError(`Fila ${n.fila}: ${r.mensaje}`);
        if (r.asignacion) asignacionesCreadas++;
        if (r.plan) planesCreados++;
        procesar(r.estado);
        filasResultado.push({ fila: n.fila, colegio: n.datos?.nombre ?? "", codigo: n.datos?.codigo ?? null, estado: r.estado, mensaje: r.mensaje, accion: p.accion });
      }
    });
  } else {
    // Parcial: cada fila en su propia transacción.
    for (const n of normalizadas) {
      const p = porFila.get(n.fila)!;
      if (p.accion === "error") {
        fallidos++;
        filasResultado.push({ fila: n.fila, colegio: n.datos?.nombre ?? "", codigo: n.datos?.codigo ?? null, estado: "fallido", mensaje: p.mensajes.join(" ") || "Fila con errores.", accion: "error" });
        continue;
      }
      try {
        const r = await db.$transaction((tx) => aplicarFila(tx, n, p, actor.id));
        if (r.asignacion) asignacionesCreadas++;
        if (r.plan) planesCreados++;
        procesar(r.estado);
        filasResultado.push({ fila: n.fila, colegio: n.datos?.nombre ?? "", codigo: n.datos?.codigo ?? null, estado: r.estado, mensaje: r.mensaje, accion: p.accion });
      } catch (error) {
        fallidos++;
        const mensaje = error instanceof Error ? error.message : "Error al importar la fila.";
        filasResultado.push({ fila: n.fila, colegio: n.datos?.nombre ?? "", codigo: n.datos?.codigo ?? null, estado: "fallido", mensaje, accion: p.accion });
      }
    }
  }

  const resultado: ImportacionResultado = {
    totalProcesado: normalizadas.length,
    creados,
    actualizados,
    omitidos,
    fallidos,
    asignacionesCreadas,
    planesCreados,
    filas: filasResultado,
  };

  // Auditoría del resumen (no se almacena el archivo original; solo su nombre saneado).
  await recordAudit(db, {
    actorUserId: actor.id,
    action: "INSERT",
    entity: "ImportacionColegios",
    entityId: null,
    after: {
      importacionMasiva: true,
      archivo: nombreArchivoSeguro(file.filename.replace(/\.(csv|xlsx)$/i, ""), "xlsx"),
      modo: opts.modo,
      estrategia: opts.estrategia,
      filas: resultado.totalProcesado,
      creados,
      actualizados,
      omitidos,
      fallidos,
    },
  });

  return resultado;
}
