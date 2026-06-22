/**
 * Errores de dominio base.
 *
 * Cada error lleva un código estable, un mensaje seguro para el cliente y un
 * estado HTTP sugerido. Las capas superiores (Actions / Route Handlers) mapean
 * estos errores a respuestas o `ActionResult` sin filtrar detalles internos.
 * Ver ARCHITECTURE.md §21 (manejo de errores).
 */

export type ErrorCode =
  | "VALIDATION"
  | "NOT_AUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "LIMITE_ASESOR"
  | "RATE_LIMITED"
  | "INTERNAL";

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly httpStatus: number;
  /** Mensaje apto para mostrarse al cliente (sin detalles internos). */
  readonly publicMessage: string;

  constructor(
    code: ErrorCode,
    publicMessage: string,
    options?: { httpStatus?: number; cause?: unknown },
  ) {
    super(publicMessage);
    this.name = new.target.name;
    this.code = code;
    this.publicMessage = publicMessage;
    this.httpStatus = options?.httpStatus ?? 400;
    if (options?.cause !== undefined) {
      this.cause = options.cause;
    }
  }
}

export class ValidationError extends AppError {
  constructor(publicMessage = "Los datos enviados no son válidos.", cause?: unknown) {
    super("VALIDATION", publicMessage, { httpStatus: 422, cause });
  }
}

export class NotAuthenticatedError extends AppError {
  constructor(publicMessage = "Debes iniciar sesión para continuar.") {
    super("NOT_AUTHENTICATED", publicMessage, { httpStatus: 401 });
  }
}

export class ForbiddenError extends AppError {
  constructor(publicMessage = "No tienes permisos para realizar esta acción.") {
    super("FORBIDDEN", publicMessage, { httpStatus: 403 });
  }
}

export class NotFoundError extends AppError {
  constructor(publicMessage = "El recurso solicitado no existe.") {
    super("NOT_FOUND", publicMessage, { httpStatus: 404 });
  }
}

export class ConflictError extends AppError {
  constructor(publicMessage = "La operación entra en conflicto con el estado actual.") {
    super("CONFLICT", publicMessage, { httpStatus: 409 });
  }
}

/** Límite estricto de 50 colegios por asesor (ARCHITECTURE.md §12). */
export class LimiteAsesorError extends AppError {
  constructor(publicMessage = "El asesor alcanzó el máximo de 50 colegios asignados.") {
    super("LIMITE_ASESOR", publicMessage, { httpStatus: 409 });
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/** Extrae un mensaje seguro para el cliente desde cualquier error. */
export function toPublicMessage(error: unknown): string {
  return isAppError(error) ? error.publicMessage : "Ocurrió un error inesperado.";
}
