import { z } from "zod";

/**
 * Evidencia/constancia del trabajo de una inducción. Bloque MÍNIMO: solo un comentario
 * o resumen y un enlace opcional. La fecha y el usuario que registra se obtienen del
 * servidor (sesión + createdAt); el cliente NUNCA los envía. Sin estado manual,
 * responsable, próxima fecha/acción, acuerdos ni porcentaje.
 */
export const evidenciaInduccionSchema = z.object({
  planInduccionId: z.string().trim().min(1),
  comentario: z.string().trim().min(1, "Escribe un comentario o resumen.").max(2000),
  enlace: z
    .string()
    .trim()
    .max(500)
    .url("El enlace debe ser una URL válida (https://…).")
    .optional(),
});
export type EvidenciaInduccionInput = z.infer<typeof evidenciaInduccionSchema>;
