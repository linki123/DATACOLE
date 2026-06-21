/**
 * Utilidades compartidas de infraestructura (ARCHITECTURE.md §3).
 */

export type ClassValue = string | number | false | null | undefined;

/**
 * Une nombres de clase de forma condicional, descartando valores vacíos.
 * Equivalente mínimo a `clsx`, sin dependencias externas.
 */
export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(" ");
}
