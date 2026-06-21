import { isAppError } from "@/lib/errors";
import type { ActionResult } from "@/types";

/** Convierte un error en un `ActionResult` seguro (sin filtrar detalles internos). */
export function failFromError(error: unknown): ActionResult<never> {
  if (isAppError(error)) {
    return { ok: false, error: { code: error.code, message: error.publicMessage } };
  }
  return { ok: false, error: { code: "INTERNAL", message: "Ocurrió un error inesperado." } };
}

/** Agrupa los issues de Zod por campo para mostrarlos en formularios. */
export function zodFieldErrors(
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>,
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fieldErrors;
}
