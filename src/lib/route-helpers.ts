import { isAppError } from "@/lib/errors";

/** Respuesta de error segura para Route Handlers (sin filtrar detalles internos). */
export function errorResponse(error: unknown): Response {
  if (isAppError(error)) {
    return Response.json({ error: error.publicMessage }, { status: error.httpStatus });
  }
  return Response.json({ error: "Ocurrió un error inesperado." }, { status: 500 });
}
