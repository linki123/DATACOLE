export type ListParamValue = string | number | boolean | undefined | null;

/**
 * Construye una URL de listado preservando parámetros (filtros, orden, página).
 * Omite valores vacíos y la página 1 (implícita). Función pura y testeable.
 */
export function buildListUrl(pathname: string, params: Record<string, ListParamValue>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (key === "page" && Number(value) <= 1) continue;
    sp.set(key, String(value));
  }
  const qs = sp.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}
