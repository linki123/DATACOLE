/** Límites y formatos aceptados por la importación masiva de colegios. */
export const IMPORT_MAX_BYTES = 2 * 1024 * 1024; // 2 MiB
export const IMPORT_MAX_FILAS = 1000; // filas de datos (sin contar la cabecera)
export const IMPORT_EXTENSIONES = [".csv", ".xlsx"] as const;

// MIME aceptados (la validación primaria es por EXTENSIÓN; los navegadores varían).
export const IMPORT_MIME = new Set<string>([
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/octet-stream",
  "",
]);

/** Columnas de la plantilla, en orden. `codigo` es la clave de idempotencia. */
export const COLUMNAS_PLANTILLA = [
  "codigo",
  "nombre",
  "ciudad",
  "distrito",
  "telefono",
  "email",
  "url",
  "estado",
  "activo",
  "asesor",
  "contacto",
  "observaciones",
] as const;

export type ColumnaPlantilla = (typeof COLUMNAS_PLANTILLA)[number];

/** Fila de ejemplo para la plantilla (datos ficticios, sin información real). */
export const FILA_EJEMPLO: Record<ColumnaPlantilla, string> = {
  codigo: "COL-001",
  nombre: "Colegio de Ejemplo",
  ciudad: "Lima",
  distrito: "Miraflores",
  telefono: "999888777",
  email: "contacto@colegio-ejemplo.edu",
  url: "https://colegio-ejemplo.edu",
  estado: "ACTIVO",
  activo: "si",
  asesor: "asesor.demo",
  contacto: "Dirección académica",
  observaciones: "Fila de ejemplo: elimínela antes de importar.",
};
