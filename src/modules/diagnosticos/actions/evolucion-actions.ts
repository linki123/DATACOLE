"use server";

import { revalidatePath } from "next/cache";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/errors";
import type { ActionResult } from "@/types";
import { eliminarVinculo, guardarVinculo, type ReglaInput } from "@/modules/diagnosticos/services/evolucion-config-service";
import { ajustarNotaManual, reevaluarColegio } from "@/modules/diagnosticos/services/evolucion-service";

function str(fd: FormData, k: string): string {
  return (fd.get(k) ?? "").toString().trim();
}
function on(fd: FormData, k: string): boolean {
  return fd.get(k) === "on" || fd.get(k) === "1";
}
function fail<T>(e: unknown): ActionResult<T> {
  if (e instanceof ValidationError) return { ok: false, error: { code: "VALIDATION", message: e.message } };
  if (e instanceof NotFoundError) return { ok: false, error: { code: "NOT_FOUND", message: e.message } };
  if (e instanceof ConflictError) return { ok: false, error: { code: "CONFLICT", message: e.message } };
  return { ok: false, error: { code: "INTERNAL", message: "No se pudo completar la operación." } };
}

export async function guardarVinculoAction(_p: ActionResult<{ id: string }> | undefined, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const reglas: ReglaInput[] = [];
  for (const nota of ["B", "A", "AD"]) {
    const regla: ReglaInput = {
      notaCode: nota,
      requiereTareaIniciada: on(fd, `${nota}.tareaIniciada`), requiereTareaCompleta: on(fd, `${nota}.tareaCompleta`), requiereReunionRealizada: on(fd, `${nota}.reunionRealizada`),
      requiereReporteCompleto: on(fd, `${nota}.reporteCompleto`), requiereEvidencia: on(fd, `${nota}.evidencia`), requiereConformidad: on(fd, `${nota}.conformidad`),
    };
    if ([regla.requiereTareaIniciada, regla.requiereTareaCompleta, regla.requiereReunionRealizada, regla.requiereReporteCompleto, regla.requiereEvidencia, regla.requiereConformidad].some(Boolean)) reglas.push(regla);
  }
  try {
    const r = await guardarVinculo({ criterioId: str(fd, "criterioId"), induccionId: str(fd, "induccionId"), reglas });
    revalidatePath("/configuracion/diagnostico-evolucion");
    return { ok: true, data: r };
  } catch (e) {
    return fail(e);
  }
}

export async function eliminarVinculoAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await eliminarVinculo(str(fd, "id"));
    revalidatePath("/configuracion/diagnostico-evolucion");
    return { ok: true, data: undefined };
  } catch (e) {
    return fail(e);
  }
}

export async function reevaluarColegioAction(_p: ActionResult<{ cambios: number; revisiones: number }> | undefined, fd: FormData): Promise<ActionResult<{ cambios: number; revisiones: number }>> {
  try {
    const r = await reevaluarColegio(str(fd, "colegioId"));
    revalidatePath(`/recuperacion`);
    return { ok: true, data: r };
  } catch (e) {
    return fail(e);
  }
}

export async function ajustarNotaManualAction(_p: ActionResult | undefined, fd: FormData): Promise<ActionResult> {
  try {
    await ajustarNotaManual({ colegioId: str(fd, "colegioId"), criterioCode: str(fd, "criterioCode"), notaCode: str(fd, "notaCode"), motivo: str(fd, "motivo") });
    revalidatePath(`/recuperacion`);
    return { ok: true, data: undefined };
  } catch (e) {
    return fail(e);
  }
}
