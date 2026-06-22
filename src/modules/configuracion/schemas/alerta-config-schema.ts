import { z } from "zod";

export const reglaAlertaUpdateSchema = z.object({
  activa: z.coerce.boolean(),
  anticipacionHoras: z.coerce.number().int().min(0, "No puede ser negativa.").max(8760).optional(),
  severidad: z.enum(["INFO", "ADVERTENCIA", "CRITICA"]),
  orden: z.coerce.number().int().min(0).max(9999),
});
export type ReglaAlertaUpdateInput = z.infer<typeof reglaAlertaUpdateSchema>;
