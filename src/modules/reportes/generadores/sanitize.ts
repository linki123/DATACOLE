/**
 * Saneo para exportaciones (Fase 10).
 *
 * Neutralización de fórmulas: las hojas de cálculo interpretan como fórmula toda
 * celda de texto cuyo primer carácter SIGNIFICATIVO sea `= + - @`, o un carácter
 * de control inicial (tab `\t`, retorno `\r`). Se consideran espacios iniciales
 * antes de comprobar. Se conserva el valor visible anteponiendo un apóstrofo.
 */
const PELIGROSOS = new Set(["=", "+", "-", "@", "\t", "\r"]);

export function neutralizarFormula(value: string): string {
  if (value.length === 0) return value;
  // Buscar el primer carácter significativo (ignora espacios iniciales normales).
  let i = 0;
  while (i < value.length && value[i] === " ") i++;
  const primero = value[i] ?? "";
  if (PELIGROSOS.has(primero) || primero === "\t" || primero === "\r") {
    return `'${value}`;
  }
  return value;
}

/** Sanea una celda: solo neutraliza cadenas; números/null se devuelven tal cual. */
export function celdaSegura(value: string | number | null): string | number | null {
  return typeof value === "string" ? neutralizarFormula(value) : value;
}

/**
 * Nombre de archivo seguro y acotado: solo `[A-Za-z0-9._-]`, sin saltos de línea
 * ni separadores de ruta. La extensión la fija el servidor (no el cliente).
 */
export function nombreArchivoSeguro(base: string, extension: "pdf" | "xlsx"): string {
  const limpio = base
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_.]+|[_.]+$/g, "")
    .slice(0, 80);
  const safe = limpio.length > 0 ? limpio : "reporte";
  return `${safe}.${extension}`;
}
