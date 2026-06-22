import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { ConflictError } from "@/lib/errors";
import type { Alcance, DashboardFiltros } from "@/modules/dashboard/types";
import type { ReporteTabla } from "@/modules/reportes/types";

/**
 * Consultas de reportes (Fase 10): SIEMPRE acotadas por alcance (aislamiento del
 * asesor) y por `limit` (rechazo explícito si se excede; nunca carga ilimitada).
 * Sin N+1: los nombres de responsables se resuelven en lote.
 */

type Filtros = DashboardFiltros;

function colegioFilter(scope: Alcance): { colegioId?: { in: string[] } } {
  return scope.colegioIds ? { colegioId: { in: scope.colegioIds } } : {};
}
function periodo(desde?: Date | null, hasta?: Date | null): { gte?: Date; lte?: Date } | undefined {
  const f: { gte?: Date; lte?: Date } = {};
  if (desde) f.gte = desde;
  if (hasta) f.lte = hasta;
  return f.gte || f.lte ? f : undefined;
}
function limitar<T>(rows: T[], limit: number): T[] {
  if (rows.length > limit) {
    throw new ConflictError(`El reporte supera el límite de ${limit} filas. Aplica más filtros para reducir el resultado.`);
  }
  return rows;
}
function fecha(d: Date | null | undefined): string {
  return d ? d.toISOString().slice(0, 10) : "";
}
function num(d: Prisma.Decimal | number | null | undefined): number | null {
  return d == null ? null : Number(d);
}
const cumplio = (fin: Date | null, limite: Date | null): string =>
  !fin || !limite ? "—" : fin <= limite ? "Cumplido" : "Incumplido";

/** Resuelve nombres de usuario en lote (sin N+1). */
async function nombresUsuarios(db: PrismaClient, ids: Array<string | null | undefined>): Promise<Map<string, string>> {
  const unicos = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  if (unicos.length === 0) return new Map();
  const users = await db.user.findMany({ where: { id: { in: unicos } }, select: { id: true, name: true } });
  return new Map(users.map((u) => [u.id, u.name]));
}

// --- Reporte: Colegios ---
export async function reporteColegios(db: PrismaClient, scope: Alcance, _filtros: Filtros, limit: number): Promise<ReporteTabla[]> {
  const colegios = limitar(
    await db.colegio.findMany({
      where: { deletedAt: null, ...(scope.colegioIds ? { id: { in: scope.colegioIds } } : {}) },
      take: limit + 1,
      orderBy: { nombre: "asc" },
      select: {
        id: true,
        nombre: true,
        ciudad: true,
        activo: true,
        estado: { select: { nombre: true } },
        asignaciones: {
          where: { activo: true, deletedAt: null },
          take: 1,
          select: { asesorProfile: { select: { user: { select: { name: true } } } } },
        },
      },
    }),
    limit,
  );
  const ids = colegios.map((c) => c.id);
  const [ultimos, planes, ticketsAbiertos, alertasActivas] = await Promise.all([
    ids.length
      ? db.$queryRaw<Array<{ colegioId: string; nivelNombre: string | null; porcentaje: Prisma.Decimal | null }>>(Prisma.sql`
          SELECT DISTINCT ON ("colegioId") "colegioId", "nivelNombre", "porcentaje"
          FROM "Diagnostico"
          WHERE "estado" = 'FINALIZADO' AND "deletedAt" IS NULL AND "colegioId" IN (${Prisma.join(ids)})
          ORDER BY "colegioId", "finalizadoAt" DESC, "id" DESC`)
      : Promise.resolve([]),
    ids.length
      ? db.planRecuperacion.findMany({
          where: { vigente: true, deletedAt: null, colegioId: { in: ids } },
          orderBy: { createdAt: "desc" },
          select: { colegioId: true, estado: true, progreso: true },
        })
      : Promise.resolve([]),
    ids.length
      ? db.ticket.groupBy({ by: ["colegioId"], where: { deletedAt: null, colegioId: { in: ids }, estado: { in: ["ABIERTO", "ASIGNADO", "EN_PROGRESO"] } }, _count: { _all: true } })
      : Promise.resolve([]),
    ids.length
      ? db.alerta.groupBy({ by: ["colegioId"], where: { deletedAt: null, estado: "ACTIVA", colegioId: { in: ids } }, _count: { _all: true } })
      : Promise.resolve([]),
  ]);
  const ultimoMap = new Map(ultimos.map((u) => [u.colegioId, u]));
  const planMap = new Map<string, { estado: string; progreso: Prisma.Decimal }>();
  for (const p of planes) if (!planMap.has(p.colegioId)) planMap.set(p.colegioId, { estado: p.estado, progreso: p.progreso });
  const ticketMap = new Map(ticketsAbiertos.map((t) => [t.colegioId, t._count._all]));
  const alertaMap = new Map(alertasActivas.map((a) => [a.colegioId as string, a._count._all]));

  const filas = colegios.map((c) => {
    const u = ultimoMap.get(c.id);
    const plan = planMap.get(c.id);
    return {
      colegio: c.nombre,
      ciudad: c.ciudad ?? "",
      estado: c.estado?.nombre ?? "Sin estado",
      registro: c.activo ? "Activo" : "Inactivo",
      asesor: c.asignaciones[0]?.asesorProfile.user.name ?? "Sin asesor",
      ultimoNivel: u?.nivelNombre ?? "Sin diagnóstico",
      ultimoPorcentaje: u ? num(u.porcentaje) : null,
      planEstado: plan?.estado ?? "—",
      planProgreso: plan ? num(plan.progreso) : null,
      ticketsAbiertos: ticketMap.get(c.id) ?? 0,
      alertasActivas: alertaMap.get(c.id) ?? 0,
    };
  });
  return [
    {
      titulo: "Colegios",
      columnas: [
        { key: "colegio", header: "Colegio" },
        { key: "ciudad", header: "Ciudad" },
        { key: "estado", header: "Estado" },
        { key: "registro", header: "Registro" },
        { key: "asesor", header: "Asesor actual" },
        { key: "ultimoNivel", header: "Último diagnóstico" },
        { key: "ultimoPorcentaje", header: "%" },
        { key: "planEstado", header: "Plan activo" },
        { key: "planProgreso", header: "Progreso %" },
        { key: "ticketsAbiertos", header: "Tickets abiertos" },
        { key: "alertasActivas", header: "Alertas activas" },
      ],
      filas,
    },
  ];
}

// --- Reporte: Diagnósticos (resumen + detalle por criterio, desde snapshots) ---
export async function reporteDiagnosticos(db: PrismaClient, scope: Alcance, filtros: Filtros, limit: number): Promise<ReporteTabla[]> {
  const finalizadoAt = periodo(filtros.desde, filtros.hasta);
  const resumen = limitar(
    await db.diagnostico.findMany({
      where: { estado: "FINALIZADO", deletedAt: null, ...colegioFilter(scope), ...(finalizadoAt ? { finalizadoAt } : {}) },
      take: limit + 1,
      orderBy: { finalizadoAt: "desc" },
      select: { finalizadoAt: true, nivelNombre: true, porcentaje: true, colegio: { select: { nombre: true } }, _count: { select: { detalles: true } } },
    }),
    limit,
  );
  const detalle = limitar(
    await db.diagnosticoDetalle.findMany({
      where: { diagnostico: { estado: "FINALIZADO", deletedAt: null, ...colegioFilter(scope), ...(finalizadoAt ? { finalizadoAt } : {}) } },
      take: limit + 1,
      orderBy: [{ diagnostico: { finalizadoAt: "desc" } }, { orden: "asc" }],
      select: {
        moduloNombre: true,
        criterioNombre: true,
        calificacionEtiqueta: true,
        valorCalificacion: true,
        diagnostico: { select: { finalizadoAt: true, colegio: { select: { nombre: true } } } },
      },
    }),
    limit,
  );
  return [
    {
      titulo: "Diagnósticos finalizados",
      nota: "Resultado histórico basado en snapshots inmutables del diagnóstico.",
      columnas: [
        { key: "colegio", header: "Colegio" },
        { key: "fecha", header: "Fecha" },
        { key: "nivel", header: "Nivel" },
        { key: "porcentaje", header: "%" },
        { key: "criterios", header: "Criterios" },
      ],
      filas: resumen.map((d) => ({
        colegio: d.colegio.nombre,
        fecha: fecha(d.finalizadoAt),
        nivel: d.nivelNombre ?? "",
        porcentaje: num(d.porcentaje),
        criterios: d._count.detalles,
      })),
    },
    {
      titulo: "Detalle por criterio",
      columnas: [
        { key: "colegio", header: "Colegio" },
        { key: "fecha", header: "Fecha" },
        { key: "modulo", header: "Módulo" },
        { key: "criterio", header: "Criterio" },
        { key: "respuesta", header: "Respuesta" },
        { key: "valor", header: "Valor" },
      ],
      filas: detalle.map((x) => ({
        colegio: x.diagnostico.colegio.nombre,
        fecha: fecha(x.diagnostico.finalizadoAt),
        modulo: x.moduloNombre,
        criterio: x.criterioNombre,
        respuesta: x.calificacionEtiqueta ?? "",
        valor: x.valorCalificacion,
      })),
    },
  ];
}

// --- Reporte: Recuperación (planes + tareas + evidencias como metadatos/enlaces) ---
export async function reporteRecuperacion(db: PrismaClient, scope: Alcance, _filtros: Filtros, limit: number): Promise<ReporteTabla[]> {
  const planes = limitar(
    await db.planRecuperacion.findMany({
      where: { deletedAt: null, ...colegioFilter(scope) },
      take: limit + 1,
      orderBy: { createdAt: "desc" },
      select: {
        estado: true,
        progreso: true,
        fechaInicio: true,
        fechaObjetivo: true,
        responsableUserId: true,
        colegio: { select: { nombre: true } },
        diagnostico: { select: { finalizadoAt: true, nivelNombre: true } },
        _count: { select: { inducciones: true } },
      },
    }),
    limit,
  );
  const tareas = limitar(
    await db.tareaPlan.findMany({
      where: { deletedAt: null, planInduccion: { deletedAt: null, plan: { deletedAt: null, ...colegioFilter(scope) } } },
      take: limit + 1,
      orderBy: { proximaFecha: "asc" },
      select: {
        titulo: true,
        avance: true,
        proximaFecha: true,
        responsableUserId: true,
        estadoTarea: { select: { nombre: true } },
        planInduccion: { select: { nombre: true, plan: { select: { colegio: { select: { nombre: true } } } } } },
      },
    }),
    limit,
  );
  const evidencias = limitar(
    await db.evidenciaPlan.findMany({
      where: { deletedAt: null, plan: { deletedAt: null, ...colegioFilter(scope) } },
      take: limit + 1,
      orderBy: { createdAt: "desc" },
      select: { id: true, nombre: true, tipoMime: true, tamanoBytes: true, createdAt: true, plan: { select: { colegio: { select: { nombre: true } } } } },
    }),
    limit,
  );
  const nombres = await nombresUsuarios(db, [...planes.map((p) => p.responsableUserId), ...tareas.map((t) => t.responsableUserId)]);

  return [
    {
      titulo: "Planes de recuperación",
      columnas: [
        { key: "colegio", header: "Colegio" },
        { key: "origen", header: "Diagnóstico de origen" },
        { key: "estado", header: "Estado" },
        { key: "progreso", header: "Progreso %" },
        { key: "inducciones", header: "Inducciones" },
        { key: "inicio", header: "Inicio" },
        { key: "objetivo", header: "Fecha objetivo" },
        { key: "responsable", header: "Responsable" },
      ],
      filas: planes.map((p) => ({
        colegio: p.colegio.nombre,
        origen: `${p.diagnostico?.nivelNombre ?? "—"}${p.diagnostico?.finalizadoAt ? ` (${fecha(p.diagnostico.finalizadoAt)})` : ""}`,
        estado: p.estado,
        progreso: num(p.progreso),
        inducciones: p._count.inducciones,
        inicio: fecha(p.fechaInicio),
        objetivo: fecha(p.fechaObjetivo),
        responsable: p.responsableUserId ? (nombres.get(p.responsableUserId) ?? "—") : "—",
      })),
    },
    {
      titulo: "Tareas",
      columnas: [
        { key: "colegio", header: "Colegio" },
        { key: "induccion", header: "Inducción" },
        { key: "tarea", header: "Tarea" },
        { key: "estado", header: "Estado" },
        { key: "avance", header: "Avance %" },
        { key: "proxima", header: "Próxima fecha" },
        { key: "responsable", header: "Responsable" },
      ],
      filas: tareas.map((t) => ({
        colegio: t.planInduccion.plan.colegio.nombre,
        induccion: t.planInduccion.nombre,
        tarea: t.titulo,
        estado: t.estadoTarea?.nombre ?? "—",
        avance: t.avance,
        proxima: fecha(t.proximaFecha),
        responsable: t.responsableUserId ? (nombres.get(t.responsableUserId) ?? "—") : "—",
      })),
    },
    {
      titulo: "Evidencias (metadatos)",
      nota: "Solo metadatos y enlace protegido; los archivos no se incrustan.",
      columnas: [
        { key: "colegio", header: "Colegio" },
        { key: "nombre", header: "Archivo" },
        { key: "tipo", header: "Tipo MIME" },
        { key: "bytes", header: "Tamaño (bytes)" },
        { key: "fecha", header: "Fecha" },
        { key: "enlace", header: "Enlace protegido" },
      ],
      filas: evidencias.map((e) => ({
        colegio: e.plan.colegio.nombre,
        nombre: e.nombre,
        tipo: e.tipoMime,
        bytes: e.tamanoBytes,
        fecha: fecha(e.createdAt),
        enlace: `/api/evidencias/${e.id}`,
      })),
    },
  ];
}

// --- Reporte: CRM (contactos + reuniones + acuerdos) ---
export async function reporteCrm(db: PrismaClient, scope: Alcance, filtros: Filtros, limit: number): Promise<ReporteTabla[]> {
  const fechaReunion = periodo(filtros.desde, filtros.hasta);
  const [contactos, reuniones, acuerdos] = await Promise.all([
    db.contacto.findMany({
      where: { deletedAt: null, ...colegioFilter(scope) },
      take: limit + 1,
      orderBy: [{ esPrincipal: "desc" }, { apellidos: "asc" }],
      select: { nombres: true, apellidos: true, cargo: true, telefono: true, email: true, esPrincipal: true, activo: true, colegio: { select: { nombre: true } }, tipoContacto: { select: { nombre: true } } },
    }),
    db.reunion.findMany({
      where: { deletedAt: null, ...colegioFilter(scope), ...(fechaReunion ? { fecha: fechaReunion } : {}) },
      take: limit + 1,
      orderBy: { fecha: "desc" },
      select: { fecha: true, asunto: true, estado: true, proximaFecha: true, responsableUserId: true, colegio: { select: { nombre: true } }, modalidad: { select: { nombre: true } } },
    }),
    db.acuerdo.findMany({
      where: { deletedAt: null, ...colegioFilter(scope) },
      take: limit + 1,
      orderBy: { createdAt: "desc" },
      select: { descripcion: true, estado: true, fechaLimite: true, requiereTicket: true, responsableUserId: true, colegio: { select: { nombre: true } }, prioridad: { select: { nombre: true } } },
    }),
  ]);
  limitar(contactos, limit);
  limitar(reuniones, limit);
  limitar(acuerdos, limit);
  const nombres = await nombresUsuarios(db, [...reuniones.map((r) => r.responsableUserId), ...acuerdos.map((a) => a.responsableUserId)]);

  return [
    {
      titulo: "Contactos",
      columnas: [
        { key: "colegio", header: "Colegio" },
        { key: "nombre", header: "Nombre" },
        { key: "tipo", header: "Tipo" },
        { key: "cargo", header: "Cargo" },
        { key: "telefono", header: "Teléfono" },
        { key: "email", header: "Email" },
        { key: "principal", header: "Principal" },
        { key: "activo", header: "Activo" },
      ],
      filas: contactos.map((c) => ({
        colegio: c.colegio.nombre,
        nombre: `${c.nombres} ${c.apellidos}`.trim(),
        tipo: c.tipoContacto?.nombre ?? "—",
        cargo: c.cargo ?? "",
        telefono: c.telefono ?? "",
        email: c.email ?? "",
        principal: c.esPrincipal ? "Sí" : "No",
        activo: c.activo ? "Sí" : "No",
      })),
    },
    {
      titulo: "Reuniones",
      columnas: [
        { key: "colegio", header: "Colegio" },
        { key: "fecha", header: "Fecha" },
        { key: "asunto", header: "Asunto" },
        { key: "modalidad", header: "Modalidad" },
        { key: "estado", header: "Estado" },
        { key: "proxima", header: "Próximo seguimiento" },
        { key: "responsable", header: "Responsable" },
      ],
      filas: reuniones.map((r) => ({
        colegio: r.colegio.nombre,
        fecha: fecha(r.fecha),
        asunto: r.asunto,
        modalidad: r.modalidad?.nombre ?? "—",
        estado: r.estado,
        proxima: fecha(r.proximaFecha),
        responsable: r.responsableUserId ? (nombres.get(r.responsableUserId) ?? "—") : "—",
      })),
    },
    {
      titulo: "Acuerdos",
      columnas: [
        { key: "colegio", header: "Colegio" },
        { key: "descripcion", header: "Descripción" },
        { key: "estado", header: "Estado" },
        { key: "prioridad", header: "Prioridad" },
        { key: "limite", header: "Fecha límite" },
        { key: "ticket", header: "Requiere ticket" },
        { key: "responsable", header: "Responsable" },
      ],
      filas: acuerdos.map((a) => ({
        colegio: a.colegio.nombre,
        descripcion: a.descripcion,
        estado: a.estado,
        prioridad: a.prioridad?.nombre ?? "—",
        limite: fecha(a.fechaLimite),
        ticket: a.requiereTicket ? "Sí" : "No",
        responsable: a.responsableUserId ? (nombres.get(a.responsableUserId) ?? "—") : "—",
      })),
    },
  ];
}

// --- Reporte: Tickets y SLA ---
export async function reporteTickets(db: PrismaClient, scope: Alcance, filtros: Filtros, limit: number): Promise<ReporteTabla[]> {
  const createdAt = periodo(filtros.desde, filtros.hasta);
  const tickets = limitar(
    await db.ticket.findMany({
      where: { deletedAt: null, ...colegioFilter(scope), ...(createdAt ? { createdAt } : {}), ...(filtros.estadoTicket ? { estado: filtros.estadoTicket as "ABIERTO" } : {}) },
      take: limit + 1,
      orderBy: { createdAt: "desc" },
      select: {
        asunto: true,
        estado: true,
        asignadoUserId: true,
        fechaPrimeraRespuesta: true,
        fechaResolucion: true,
        fechaLimite: true,
        fechaLimitePrimeraRespuesta: true,
        createdAt: true,
        colegio: { select: { nombre: true } },
        categoria: { select: { nombre: true } },
        prioridad: { select: { nombre: true } },
        _count: { select: { eventos: true } },
      },
    }),
    limit,
  );
  const nombres = await nombresUsuarios(db, tickets.map((t) => t.asignadoUserId));
  return [
    {
      titulo: "Tickets y SLA",
      nota: "Cumplimiento por fechas persistidas; cancelados/no configurados quedan como «—».",
      columnas: [
        { key: "colegio", header: "Colegio" },
        { key: "asunto", header: "Asunto" },
        { key: "categoria", header: "Categoría" },
        { key: "prioridad", header: "Prioridad" },
        { key: "responsable", header: "Responsable" },
        { key: "estado", header: "Estado" },
        { key: "creado", header: "Creado" },
        { key: "primeraResp", header: "1.ª respuesta" },
        { key: "cumpleResp", header: "SLA 1.ª resp." },
        { key: "resuelto", header: "Resolución" },
        { key: "cumpleResol", header: "SLA resolución" },
        { key: "eventos", header: "Eventos" },
      ],
      filas: tickets.map((t) => ({
        colegio: t.colegio.nombre,
        asunto: t.asunto,
        categoria: t.categoria?.nombre ?? "—",
        prioridad: t.prioridad?.nombre ?? "—",
        responsable: t.asignadoUserId ? (nombres.get(t.asignadoUserId) ?? "—") : "Sin asignar",
        estado: t.estado,
        creado: fecha(t.createdAt),
        primeraResp: fecha(t.fechaPrimeraRespuesta),
        cumpleResp: t.estado === "CANCELADO" ? "—" : cumplio(t.fechaPrimeraRespuesta, t.fechaLimitePrimeraRespuesta),
        resuelto: fecha(t.fechaResolucion),
        cumpleResol: t.estado === "CANCELADO" ? "—" : cumplio(t.fechaResolucion, t.fechaLimite),
        eventos: t._count.eventos,
      })),
    },
  ];
}

/** Carga por asesor (para el reporte ejecutivo): asignaciones activas dentro del alcance. */
export async function cargaPorAsesor(db: PrismaClient, scope: Alcance, limit: number): Promise<ReporteTabla> {
  const grupos = await db.asignacionColegio.groupBy({
    by: ["asesorProfileId"],
    where: { activo: true, deletedAt: null, ...(scope.colegioIds ? { colegioId: { in: scope.colegioIds } } : {}) },
    _count: { _all: true },
  });
  const perfiles = await db.asesorProfile.findMany({
    where: { id: { in: grupos.map((g) => g.asesorProfileId) } },
    select: { id: true, maxColegios: true, user: { select: { name: true } } },
  });
  const perfilMap = new Map(perfiles.map((p) => [p.id, p]));
  const filas = limitar(grupos, limit).map((g) => {
    const p = perfilMap.get(g.asesorProfileId);
    return { asesor: p?.user.name ?? "—", asignados: g._count._all, maximo: p?.maxColegios ?? 0 };
  });
  filas.sort((a, b) => b.asignados - a.asignados);
  return {
    titulo: "Carga por asesor",
    columnas: [
      { key: "asesor", header: "Asesor" },
      { key: "asignados", header: "Colegios asignados" },
      { key: "maximo", header: "Máximo" },
    ],
    filas,
  };
}
