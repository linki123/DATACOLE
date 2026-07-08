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

/** Criterios (checklist) pendientes de la ruta activa del colegio (sin marcar). */
export async function criteriosPendientes(colegioId: string, db: DbClient = prisma) {
  const rows = await db.tareaPlan.findMany({
    where: { deletedAt: null, completado: false, planInduccion: { deletedAt: null, plan: { colegioId, deletedAt: null, estado: { in: ["ABIERTO", "EN_PROGRESO"] } } } },
    orderBy: [{ planInduccion: { orden: "asc" } }, { orden: "asc" }],
    take: 5,
    select: { id: true, titulo: true, planInduccion: { select: { nombre: true } } },
  });
  return rows.map((r) => ({ id: r.id, titulo: r.titulo, induccionNombre: r.planInduccion.nombre }));
}

export async function alertasActivasCount(colegioId: string, db: DbClient = prisma): Promise<number> {
  return db.alerta.count({ where: { colegioId, estado: "ACTIVA", deletedAt: null } });
}

export type ActividadItem = { tipo: string; texto: string; fecha: Date };

/** Actividad reciente: últimas filas por entidad (consultas acotadas), fusionadas y ordenadas. */
export async function actividadReciente(colegioId: string, db: DbClient = prisma): Promise<ActividadItem[]> {
  const [reuniones, diagnosticos] = await Promise.all([
    db.reunion.findMany({ where: { colegioId, deletedAt: null }, orderBy: { createdAt: "desc" }, take: 5, select: { asunto: true, createdAt: true } }),
    db.diagnostico.findMany({ where: { colegioId, deletedAt: null }, orderBy: { createdAt: "desc" }, take: 5, select: { estado: true, createdAt: true } }),
  ]);
  const items: ActividadItem[] = [
    ...reuniones.map((r) => ({ tipo: "Reunión", texto: r.asunto, fecha: r.createdAt })),
    ...diagnosticos.map((d) => ({ tipo: "Diagnóstico", texto: d.estado === "FINALIZADO" ? "Diagnóstico finalizado" : "Diagnóstico en borrador", fecha: d.createdAt })),
  ];
  return items.sort((a, b) => b.fecha.getTime() - a.fecha.getTime()).slice(0, 8);
}
