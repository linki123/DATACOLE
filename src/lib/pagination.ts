/**
 * Helpers de paginación del lado del servidor.
 *
 * Funciones puras (sin Prisma) para normalizar parámetros de entrada, calcular
 * `skip`/`take` y construir resultados paginados consistentes.
 * Ver ARCHITECTURE.md §7 (estrategia de PostgreSQL y Prisma).
 */

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export type PaginationParams = {
  page: number;
  pageSize: number;
};

/** Entrada cruda (p. ej. desde `searchParams`), aún sin normalizar. */
export type PaginationInput = {
  page?: number | string | null;
  pageSize?: number | string | null;
};

export type PaginatedResult<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
};

function toPositiveInt(value: number | string | null | undefined, fallback: number): number {
  const parsed = typeof value === "string" ? Number.parseInt(value, 10) : value;
  if (parsed === null || parsed === undefined || Number.isNaN(parsed) || parsed < 1) {
    return fallback;
  }
  return Math.floor(parsed);
}

/** Normaliza entradas crudas a parámetros válidos y acotados (`MAX_PAGE_SIZE`). */
export function normalizePagination(input: PaginationInput = {}): PaginationParams {
  const page = toPositiveInt(input.page, DEFAULT_PAGE);
  const pageSize = Math.min(toPositiveInt(input.pageSize, DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE);
  return { page, pageSize };
}

/** Calcula `skip`/`take` para consultas por desplazamiento (offset). */
export function toSkipTake({ page, pageSize }: PaginationParams): { skip: number; take: number } {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

/** Construye un resultado paginado a partir de los ítems de la página y el total. */
export function buildPaginatedResult<T>(
  items: T[],
  total: number,
  { page, pageSize }: PaginationParams,
): PaginatedResult<T> {
  const totalPages = pageSize > 0 ? Math.ceil(total / pageSize) : 0;
  return {
    items,
    page,
    pageSize,
    total,
    totalPages,
    hasPreviousPage: page > 1,
    hasNextPage: page < totalPages,
  };
}
