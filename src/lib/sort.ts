export type SortDir = "asc" | "desc";

export type SortParam<F extends string> = { field: F; dir: SortDir };

/**
 * Valida el orden recibido por la URL contra una **lista blanca estricta**.
 * Si el campo no está permitido devuelve `undefined` (el repositorio aplica su
 * orden por defecto de forma segura). Nunca acepta nombres arbitrarios.
 */
export function parseSort<F extends string>(
  allowed: readonly F[],
  rawField?: string | null,
  rawDir?: string | null,
): SortParam<F> | undefined {
  if (!rawField || !(allowed as readonly string[]).includes(rawField)) {
    return undefined;
  }
  return { field: rawField as F, dir: rawDir === "desc" ? "desc" : "asc" };
}
