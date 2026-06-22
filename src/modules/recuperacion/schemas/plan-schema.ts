import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).optional();
const optionalDate = z.string().trim().max(20).optional();

// El plan se genera AUTOMÁTICAMENTE al finalizar el diagnóstico (no hay creación manual).
export const planUpdateSchema = z.object({
  objetivo: optionalText(2000),
  fechaObjetivo: optionalDate,
  observaciones: optionalText(2000),
});
export type PlanUpdateInput = z.infer<typeof planUpdateSchema>;

export const responsablePlanSchema = z.object({
  id: z.string().trim().min(1),
  responsableUserId: z.string().trim().optional(),
});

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

/** Campos OPERATIVOS de una tarea (lo que el asesor puede editar: NO título/peso/orden). */
export const tareaOperativaSchema = z.object({
  estadoTareaId: z.string().trim().optional(),
  responsableUserId: z.string().trim().optional(),
  acuerdos: optionalText(2000),
  proximaAccion: optionalText(500),
  proximaFecha: optionalDate,
  observaciones: optionalText(2000),
});
export type TareaOperativaInput = z.infer<typeof tareaOperativaSchema>;

export const avanceSchema = z.object({ avance: z.coerce.number().int().min(0, "Mínimo 0.").max(100, "Máximo 100.") });
