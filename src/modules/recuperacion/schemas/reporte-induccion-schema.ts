import { z } from "zod";

const optText = (max: number) => z.string().trim().max(max).optional();
const optUrl = z
  .string()
  .trim()
  .max(2000)
  .url("URL inválida.")
  .optional()
  .or(z.literal("").transform(() => undefined));

/**
 * Reporte/seguimiento de una inducción. `proximaAccion` y `proximaFecha` son
 * obligatorias (todo seguimiento define el siguiente paso). El resto de la evidencia
 * mínima se exige al CERRAR (ver servicio). `cerrar` marca el reporte como cierre.
 */
export const reporteInduccionSchema = z.object({
  planInduccionId: z.string().trim().min(1),
  // El responsable NO se acepta del cliente: lo fija el servidor desde la asignación activa.
  registroHelpdesk: optText(200),
  capturaUrl: optUrl,
  grabacionUrl: optUrl,
  acuerdosCierre: optText(2000),
  proximaAccion: z.string().trim().min(1, "La próxima acción es obligatoria.").max(500),
  proximaFecha: z.string().trim().min(1, "La próxima fecha es obligatoria.").max(20),
  observaciones: optText(2000),
  cerrar: z.coerce.boolean().optional(),
  // Reunión de origen (trazabilidad reunión→reporte). Opcional.
  reunionId: z.string().trim().min(1).optional(),
});

export type ReporteInduccionInput = z.infer<typeof reporteInduccionSchema>;
