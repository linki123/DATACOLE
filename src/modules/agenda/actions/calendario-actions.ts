"use server";

import { revalidatePath } from "next/cache";
import { failFromError } from "@/lib/action-helpers";
import { actualizarHorarioActividad, getActividadDetalle, marcarEstadoActividad, reprogramarActividad } from "@/modules/actividades/services/actividad-service";
import { actualizarEventoCalendario, actualizarHorarioReunion, cancelarReunion, crearEventoCalendario, getEventoReunionEditable, realizarReunion, reprogramarReunion, type EventoReunionEditable } from "@/modules/reuniones/services/reunion-service";
import { getConteoMetaOficialHoy } from "@/modules/metas/services/meta-report-service";
import type { ActividadDetalle } from "@/modules/actividades/types";
import type { ActionResult } from "@/types";

/** Revalida todas las vistas que muestran las métricas de reuniones agendadas. */
function revalidarMetricasReunion(): void {
  for (const p of ["/agenda", "/mi-jornada", "/metas", "/dashboard"]) revalidatePath(p);
}

function done(): ActionResult {
  revalidarMetricasReunion();
  return { ok: true, data: undefined };
}

/** Crea una reunión PROGRAMADA desde el calendario (multi-asesor para jefatura). */
export async function crearEventoCalendarioAction(_p: ActionResult<{ message: string }> | undefined, fd: FormData): Promise<ActionResult<{ message: string }>> {
  const colegioId = String(fd.get("colegioId") ?? "");
  const titulo = String(fd.get("titulo") ?? "").trim();
  const fecha = String(fd.get("fecha") ?? "");
  if (!colegioId || !titulo || !fecha) return { ok: false, error: { code: "VALIDATION", message: "Completa título, colegio y horario." } };
  try {
    await crearEventoCalendario({
      colegioId,
      titulo,
      fecha,
      fin: String(fd.get("fin") ?? "") || undefined,
      descripcion: String(fd.get("descripcion") ?? "") || undefined,
      ubicacionEnlace: String(fd.get("ubicacionEnlace") ?? "") || undefined,
      planInduccionIds: fd.getAll("planInduccionIds").map(String).filter(Boolean),
      asignadosUserIds: fd.getAll("asignadosUserIds").map(String).filter(Boolean),
      asignarATodos: String(fd.get("asignarATodos") ?? "") === "1",
    });
  } catch (e) {
    return failFromError(e);
  }
  revalidarMetricasReunion();
  // Contador VIVO del creador (si agendó para sí mismo, refleja el +1 inmediato).
  const c = await getConteoMetaOficialHoy("REUNIONES_AGENDADAS").catch(() => ({ resultado: 0, objetivo: 4 as number | null }));
  return { ok: true, data: { message: `Reunión agendada. Reuniones agendadas hoy: ${c.resultado} / ${c.objetivo ?? "—"}.` } };
}

/** Reprograma arrastrando entre días (conserva la hora; usado en Mes/Agenda). */
export async function reprogramarEventoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const kind = String(fd.get("kind") ?? "");
  const refId = String(fd.get("refId") ?? "");
  const fechaNueva = String(fd.get("fechaNueva") ?? "");
  if (!refId || !fechaNueva) return { ok: false, error: { code: "VALIDATION", message: "Datos de reprogramación incompletos." } };
  try {
    if (kind === "pendiente") await reprogramarActividad(refId, fechaNueva);
    else if (kind === "reunion") await reprogramarReunion(refId, fechaNueva, "Reprogramada desde el calendario");
    else return { ok: false, error: { code: "VALIDATION", message: "Este evento no puede reprogramarse." } };
  } catch (e) {
    return failFromError(e);
  }
  return done();
}

/** Mueve (cambia inicio) o redimensiona (cambia fin) en las vistas Día/Semana. */
export async function actualizarHorarioEventoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const kind = String(fd.get("kind") ?? "");
  const refId = String(fd.get("refId") ?? "");
  const inicio = String(fd.get("inicio") ?? "");
  const fin = String(fd.get("fin") ?? "") || undefined;
  if (!refId || !inicio) return { ok: false, error: { code: "VALIDATION", message: "Horario inválido." } };
  try {
    if (kind === "pendiente") await actualizarHorarioActividad(refId, inicio, fin);
    else await actualizarHorarioReunion(refId, inicio, fin);
  } catch (e) {
    return failFromError(e);
  }
  return done();
}

/** Marca un evento como realizado (la reunión registra su resultado en este momento). */
export async function realizarEventoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const kind = String(fd.get("kind") ?? "");
  const refId = String(fd.get("refId") ?? "");
  if (!refId) return { ok: false, error: { code: "VALIDATION", message: "Evento inválido." } };
  try {
    if (kind === "pendiente") {
      await marcarEstadoActividad(refId, "REALIZADA");
    } else {
      await realizarReunion(refId, String(fd.get("resultado") ?? "") || "Reunión realizada", undefined, String(fd.get("realizadaAt") ?? "") || undefined);
    }
  } catch (e) {
    return failFromError(e);
  }
  return done();
}

/** Edita los campos compartidos de una reunión (una asignación o todo el grupo). */
export async function actualizarEventoCalendarioAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const id = String(fd.get("id") ?? "");
  const colegioId = String(fd.get("colegioId") ?? "");
  const titulo = String(fd.get("titulo") ?? "").trim();
  const fecha = String(fd.get("fecha") ?? "");
  if (!id || !colegioId || !titulo || !fecha) return { ok: false, error: { code: "VALIDATION", message: "Completa título, colegio y horario." } };
  const alcance = String(fd.get("alcance") ?? "una") === "grupo" ? "grupo" : "una";
  try {
    await actualizarEventoCalendario(
      id,
      {
        titulo,
        colegioId,
        descripcion: String(fd.get("descripcion") ?? "") || undefined,
        ubicacionEnlace: String(fd.get("ubicacionEnlace") ?? "") || undefined,
        fecha,
        fin: String(fd.get("fin") ?? "") || undefined,
        recordatorioMinutos: 60,
        planInduccionIds: fd.getAll("planInduccionIds").map(String).filter(Boolean),
      },
      alcance,
    );
  } catch (e) {
    return failFromError(e);
  }
  return done();
}

/** Carga los datos editables de una reunión (precarga del formulario de edición). */
export async function eventoReunionEditableAction(id: string): Promise<ActionResult<EventoReunionEditable>> {
  try {
    return { ok: true, data: await getEventoReunionEditable(id) };
  } catch (e) {
    return failFromError(e);
  }
}

/** Carga el detalle de un pendiente para editarlo desde el panel. */
export async function actividadDetalleAction(id: string): Promise<ActionResult<ActividadDetalle>> {
  try {
    return { ok: true, data: await getActividadDetalle(id) };
  } catch (e) {
    return failFromError(e);
  }
}

/** Cancela un evento (cada asignado conserva su estado; en pendientes es por asignación). */
export async function cancelarEventoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  const kind = String(fd.get("kind") ?? "");
  const refId = String(fd.get("refId") ?? "");
  if (!refId) return { ok: false, error: { code: "VALIDATION", message: "Evento inválido." } };
  try {
    if (kind === "pendiente") await marcarEstadoActividad(refId, "CANCELADA");
    else await cancelarReunion(refId, String(fd.get("motivo") ?? "") || "Cancelada desde el calendario");
  } catch (e) {
    return failFromError(e);
  }
  return done();
}
