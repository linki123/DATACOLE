import { z } from "zod";

export const acuerdoCreateSchema = z.object({
  reunionId: z.string().trim().min(1),
  descripcion: z.string().trim().min(1, "La descripción es obligatoria.").max(2000),
  responsableUserId: z.string().trim().optional(),
  fechaLimite: z.string().trim().max(40).optional(),
  requiereTicket: z.coerce.boolean(),
});
export type AcuerdoCreateInput = z.infer<typeof acuerdoCreateSchema>;

export const acuerdoUpdateSchema = acuerdoCreateSchema.omit({ reunionId: true });
export type AcuerdoUpdateInput = z.infer<typeof acuerdoUpdateSchema>;

export const cambiarEstadoAcuerdoSchema = z.object({ estado: z.enum(["EN_PROGRESO", "CUMPLIDO", "CANCELADO"]) });
