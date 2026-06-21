/** Formatos permitidos para evidencias (seguros y necesarios) y mapa MIME → extensiones. */
export const EVIDENCIA_MIME_EXT: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

export const EVIDENCIA_EXTENSIONES = Object.values(EVIDENCIA_MIME_EXT).flat();

/** Límite de tamaño por evidencia (configurable por entorno; 8 MiB por defecto). */
export const EVIDENCIA_MAX_BYTES = Number(process.env.EVIDENCIA_MAX_BYTES ?? 8 * 1024 * 1024);
