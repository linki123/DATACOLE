import type { DbClient } from "@/lib/db";
import { construirDedupeKey, type TipoAlerta } from "@/modules/alertas/tipos";
import type { CondicionAlerta, ReglaRow, Severidad } from "@/modules/alertas/repositories/alerta-repository";

const HORA_MS = 3_600_000;

/**
 * Detecta todas las condiciones de alerta vigentes (solo para tipos con regla
 * ACTIVA). Condiciones según los requisitos; las ventanas "próximo" usan
 * `anticipacionHoras` de la regla. PLAN_ATRASADO = `fechaObjetivo` pasada (no
 * "sin avance en ventana": no hay modelo fiable de última actualización).
 */
export async function detectarCondiciones(db: DbClient, ahora: Date, reglas: ReglaRow[]): Promise<CondicionAlerta[]> {
  const byTipo = new Map<TipoAlerta, ReglaRow>(reglas.map((r) => [r.tipo, r]));
  const activa = (t: TipoAlerta) => byTipo.get(t)?.activa === true;
  const sev = (t: TipoAlerta): Severidad => byTipo.get(t)?.severidad ?? "ADVERTENCIA";
  const ventanaFin = (t: TipoAlerta) => new Date(ahora.getTime() + (byTipo.get(t)?.anticipacionHoras ?? 0) * HORA_MS);
  const out: CondicionAlerta[] = [];
  const push = (
    tipo: TipoAlerta,
    entidadTipo: string,
    entidadId: string,
    colegioId: string | null,
    fechaRelevante: Date | null,
    titulo: string,
    descripcion: string,
    responsableUserId: string | null,
    metadata: Record<string, unknown> | null = null,
  ) => {
    out.push({ tipo, entidadTipo, entidadId, colegioId, fechaRelevante, severidad: sev(tipo), titulo, descripcion, responsableUserId, metadata, dedupeKey: construirDedupeKey(tipo, entidadId, fechaRelevante) });
  };

  // ---- Tickets operativos ----
  const tieneTicketAlerta =
    activa("TICKET_SIN_RESPONSABLE") || activa("TICKET_PRIMERA_RESPUESTA_PROXIMA") || activa("TICKET_PRIMERA_RESPUESTA_VENCIDA") || activa("TICKET_RESOLUCION_PROXIMA") || activa("TICKET_RESOLUCION_VENCIDA");
  if (tieneTicketAlerta) {
    const tickets = await db.ticket.findMany({
      where: { deletedAt: null, estado: { in: ["ABIERTO", "ASIGNADO", "EN_PROGRESO"] } },
      select: { id: true, asunto: true, colegioId: true, asignadoUserId: true, fechaLimite: true, fechaLimitePrimeraRespuesta: true, fechaPrimeraRespuesta: true },
    });
    const finPR = ventanaFin("TICKET_PRIMERA_RESPUESTA_PROXIMA");
    const finRes = ventanaFin("TICKET_RESOLUCION_PROXIMA");
    for (const t of tickets) {
      const desc = `Ticket: ${t.asunto}`;
      if (activa("TICKET_SIN_RESPONSABLE") && !t.asignadoUserId) {
        push("TICKET_SIN_RESPONSABLE", "TICKET", t.id, t.colegioId, null, "Ticket sin responsable", desc, null);
      }
      if (!t.fechaPrimeraRespuesta && t.fechaLimitePrimeraRespuesta) {
        if (activa("TICKET_PRIMERA_RESPUESTA_VENCIDA") && t.fechaLimitePrimeraRespuesta < ahora) {
          push("TICKET_PRIMERA_RESPUESTA_VENCIDA", "TICKET", t.id, t.colegioId, t.fechaLimitePrimeraRespuesta, "1.ª respuesta vencida", desc, t.asignadoUserId);
        } else if (activa("TICKET_PRIMERA_RESPUESTA_PROXIMA") && t.fechaLimitePrimeraRespuesta >= ahora && t.fechaLimitePrimeraRespuesta <= finPR) {
          push("TICKET_PRIMERA_RESPUESTA_PROXIMA", "TICKET", t.id, t.colegioId, t.fechaLimitePrimeraRespuesta, "1.ª respuesta por vencer", desc, t.asignadoUserId);
        }
      }
      if (activa("TICKET_RESOLUCION_VENCIDA") && t.fechaLimite < ahora) {
        push("TICKET_RESOLUCION_VENCIDA", "TICKET", t.id, t.colegioId, t.fechaLimite, "Resolución vencida", desc, t.asignadoUserId);
      } else if (activa("TICKET_RESOLUCION_PROXIMA") && t.fechaLimite >= ahora && t.fechaLimite <= finRes) {
        push("TICKET_RESOLUCION_PROXIMA", "TICKET", t.id, t.colegioId, t.fechaLimite, "Resolución por vencer", desc, t.asignadoUserId);
      }
    }
  }

  // ---- Reuniones ----
  if (activa("REUNION_PROXIMA") || activa("SEGUIMIENTO_VENCIDO")) {
    const reuniones = await db.reunion.findMany({
      where: { deletedAt: null, estado: { in: ["PROGRAMADA", "REALIZADA"] } },
      select: { id: true, asunto: true, colegioId: true, responsableUserId: true, fecha: true, proximaFecha: true, estado: true },
    });
    const finReunion = ventanaFin("REUNION_PROXIMA");
    for (const r of reuniones) {
      if (activa("REUNION_PROXIMA") && r.estado === "PROGRAMADA" && r.fecha >= ahora && r.fecha <= finReunion) {
        push("REUNION_PROXIMA", "REUNION", r.id, r.colegioId, r.fecha, "Reunión próxima", `Reunión: ${r.asunto}`, r.responsableUserId);
      }
      if (activa("SEGUIMIENTO_VENCIDO") && r.proximaFecha && r.proximaFecha < ahora) {
        push("SEGUIMIENTO_VENCIDO", "REUNION", r.id, r.colegioId, r.proximaFecha, "Seguimiento vencido", `Seguimiento de: ${r.asunto}`, r.responsableUserId);
      }
    }
  }

  // ---- Acuerdos ----
  if (activa("ACUERDO_PROXIMO") || activa("ACUERDO_VENCIDO")) {
    const acuerdos = await db.acuerdo.findMany({
      where: { deletedAt: null, estado: { in: ["PENDIENTE", "EN_PROGRESO"] }, fechaLimite: { not: null } },
      select: { id: true, descripcion: true, colegioId: true, responsableUserId: true, fechaLimite: true, reunionId: true },
    });
    const finAcuerdo = ventanaFin("ACUERDO_PROXIMO");
    for (const a of acuerdos) {
      const fl = a.fechaLimite as Date;
      const meta = { reunionId: a.reunionId };
      if (activa("ACUERDO_VENCIDO") && fl < ahora) {
        push("ACUERDO_VENCIDO", "ACUERDO", a.id, a.colegioId, fl, "Acuerdo vencido", `Acuerdo: ${a.descripcion.slice(0, 140)}`, a.responsableUserId, meta);
      } else if (activa("ACUERDO_PROXIMO") && fl >= ahora && fl <= finAcuerdo) {
        push("ACUERDO_PROXIMO", "ACUERDO", a.id, a.colegioId, fl, "Acuerdo por vencer", `Acuerdo: ${a.descripcion.slice(0, 140)}`, a.responsableUserId, meta);
      }
    }
  }

  // ---- Tareas de recuperación ----
  if (activa("TAREA_PROXIMA") || activa("TAREA_VENCIDA")) {
    const tareas = await db.tareaPlan.findMany({
      where: { deletedAt: null, avance: { lt: 100 }, proximaFecha: { not: null }, planInduccion: { deletedAt: null, plan: { deletedAt: null, estado: { in: ["ABIERTO", "EN_PROGRESO"] } } } },
      select: { id: true, titulo: true, proximaFecha: true, responsableUserId: true, planInduccion: { select: { planId: true, plan: { select: { colegioId: true } } } } },
    });
    const finTarea = ventanaFin("TAREA_PROXIMA");
    for (const t of tareas) {
      const pf = t.proximaFecha as Date;
      const colegioId = t.planInduccion.plan.colegioId;
      const meta = { planId: t.planInduccion.planId };
      if (activa("TAREA_VENCIDA") && pf < ahora) {
        push("TAREA_VENCIDA", "TAREA", t.id, colegioId, pf, "Tarea vencida", `Tarea: ${t.titulo}`, t.responsableUserId, meta);
      } else if (activa("TAREA_PROXIMA") && pf >= ahora && pf <= finTarea) {
        push("TAREA_PROXIMA", "TAREA", t.id, colegioId, pf, "Tarea por vencer", `Tarea: ${t.titulo}`, t.responsableUserId, meta);
      }
    }
  }

  // ---- Planes atrasados ----
  if (activa("PLAN_ATRASADO")) {
    const planes = await db.planRecuperacion.findMany({
      where: { deletedAt: null, estado: { in: ["ABIERTO", "EN_PROGRESO"] }, fechaObjetivo: { not: null, lt: ahora } },
      select: { id: true, colegioId: true, responsableUserId: true, fechaObjetivo: true },
    });
    for (const p of planes) {
      push("PLAN_ATRASADO", "PLAN", p.id, p.colegioId, p.fechaObjetivo, "Plan de recuperación atrasado", "El plan superó su fecha objetivo.", p.responsableUserId);
    }
  }

  return out;
}
