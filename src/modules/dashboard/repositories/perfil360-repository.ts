import { prisma } from "@/lib/prisma";
import type { DbClient } from "@/lib/db";

/** Lecturas acotadas (resumen) para el perfil 360. Cada sección es una sola consulta. */

export async function ultimoDiagnostico(colegioId: string, db: DbClient = prisma) {
  return db.diagnostico.findFirst({
    where: { colegioId, estado: "FINALIZADO", deletedAt: null },
    orderBy: [{ finalizadoAt: "desc" }, { id: "desc" }],
    select: { id: true, nivelCode: true, nivelNombre: true, porcentaje: true, finalizadoAt: true },
  });
}

export async function historialDiagnosticosCount(colegioId: string, db: DbClient = prisma): Promise<number> {
  return db.diagnostico.count({ where: { colegioId, estado: "FINALIZADO", deletedAt: null } });
}

export async function planActivo(colegioId: string, db: DbClient = prisma) {
  return db.planRecuperacion.findFirst({
    where: { colegioId, estado: { in: ["ABIERTO", "EN_PROGRESO"] }, deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: { id: true, estado: true, progreso: true },
  });
}

export async function proximasTareas(colegioId: string, db: DbClient = prisma) {
  const rows = await db.tareaPlan.findMany({
    where: { deletedAt: null, avance: { lt: 100 }, proximaFecha: { not: null }, planInduccion: { deletedAt: null, plan: { colegioId, deletedAt: null, estado: { in: ["ABIERTO", "EN_PROGRESO"] } } } },
    orderBy: { proximaFecha: "asc" },
    take: 5,
    select: { id: true, titulo: true, proximaFecha: true, avance: true },
  });
  return rows;
}

export async function ticketsResumen(colegioId: string, ahora: Date, db: DbClient = prisma): Promise<{ abiertos: number; vencidos: number }> {
  const [abiertos, vencidos] = await Promise.all([
    db.ticket.count({ where: { colegioId, deletedAt: null, estado: { in: ["ABIERTO", "ASIGNADO", "EN_PROGRESO"] } } }),
    db.ticket.count({ where: { colegioId, deletedAt: null, estado: { in: ["ABIERTO", "ASIGNADO", "EN_PROGRESO"] }, fechaResolucion: null, fechaLimite: { lt: ahora } } }),
  ]);
  return { abiertos, vencidos };
}

export async function alertasActivasCount(colegioId: string, db: DbClient = prisma): Promise<number> {
  return db.alerta.count({ where: { colegioId, estado: "ACTIVA", deletedAt: null } });
}

export type ActividadItem = { tipo: string; texto: string; fecha: Date };

/** Actividad reciente: últimas filas por entidad (consultas acotadas), fusionadas y ordenadas. */
export async function actividadReciente(colegioId: string, db: DbClient = prisma): Promise<ActividadItem[]> {
  const [tickets, reuniones, diagnosticos] = await Promise.all([
    db.ticket.findMany({ where: { colegioId, deletedAt: null }, orderBy: { createdAt: "desc" }, take: 5, select: { asunto: true, createdAt: true } }),
    db.reunion.findMany({ where: { colegioId, deletedAt: null }, orderBy: { createdAt: "desc" }, take: 5, select: { asunto: true, createdAt: true } }),
    db.diagnostico.findMany({ where: { colegioId, deletedAt: null }, orderBy: { createdAt: "desc" }, take: 5, select: { estado: true, createdAt: true } }),
  ]);
  const items: ActividadItem[] = [
    ...tickets.map((t) => ({ tipo: "Ticket", texto: t.asunto, fecha: t.createdAt })),
    ...reuniones.map((r) => ({ tipo: "Reunión", texto: r.asunto, fecha: r.createdAt })),
    ...diagnosticos.map((d) => ({ tipo: "Diagnóstico", texto: d.estado === "FINALIZADO" ? "Diagnóstico finalizado" : "Diagnóstico en borrador", fecha: d.createdAt })),
  ];
  return items.sort((a, b) => b.fecha.getTime() - a.fecha.getTime()).slice(0, 8);
}
