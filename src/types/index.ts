/**
 * Tipos transversales compartidos (ARCHITECTURE.md §3).
 */
import type { ErrorCode } from "@/lib/errors";

export type { PaginationParams, PaginationInput, PaginatedResult } from "@/lib/pagination";

/** Error serializable y seguro para devolver a la UI desde una Server Action. */
export type ActionError = {
  code: ErrorCode;
  message: string;
  /** Errores de validación por campo (opcional). */
  fieldErrors?: Record<string, string[]>;
};

/**
 * Resultado uniforme de una Server Action: éxito tipado o error seguro.
 * Permite a la UI manejar éxito / validación / permisos / errores de forma
 * homogénea sin exponer detalles internos.
 */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: ActionError };
