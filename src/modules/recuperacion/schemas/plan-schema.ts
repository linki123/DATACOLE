import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).optional();
const optionalDate = z.string().trim().max(20).optional();

export const crearPlanSchema = z.object({ diagnosticoId: z.string().trim().min(1) });
export type CrearPlanInput = z.infer<typeof crearPlanSchema>;

export const planUpdateSchema = z.object({
  responsableUserId: z.string().trim().optional(),
  objetivo: optionalText(2000),
  fechaObjetivo: optionalDate,
  observaciones: optionalText(2000),
});
export type PlanUpdateInput = z.infer<typeof planUpdateSchema>;

export const agregarInduccionSchema = z.object({
  planId: z.string().trim().min(1),
  induccionId: z.string().trim().min(1, "Selecciona una inducción."),
});

export const cambiarEstadoSchema = z.object({ estado: z.enum(["EN_PROGRESO", "CERRADO", "CANCELADO"]) });

export const tareaSchema = z.object({
  titulo: z.string().trim().min(1, "El título es obligatorio.").max(200),
  descripcion: optionalText(2000),
  peso: z.coerce.number().int().min(1, "El peso debe ser al menos 1.").max(1000),
  estadoTareaId: z.string().trim().optional(),
  responsableUserId: z.string().trim().optional(),
  acuerdos: optionalText(2000),
  proximaAccion: optionalText(500),
  proximaFecha: optionalDate,
  observaciones: optionalText(2000),
});
export type TareaInput = z.infer<typeof tareaSchema>;

export const avanceSchema = z.object({ avance: z.coerce.number().int().min(0, "Mínimo 0.").max(100, "Máximo 100.") });
