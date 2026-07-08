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

// Criterio (estructura, jefatura): SOLO título, descripción y peso. Sin campos operativos
// (estado/responsable/fechas/acuerdos/observaciones se eliminaron del criterio).
export const tareaSchema = z.object({
  titulo: z.string().trim().min(1, "El título es obligatorio.").max(200),
  descripcion: optionalText(2000),
  peso: z.coerce.number().int().min(1, "El peso debe ser al menos 1.").max(1000),
});
export type TareaInput = z.infer<typeof tareaSchema>;

// Marcar/desmarcar un criterio (checklist). El autor se toma de la sesión.
export const completadoSchema = z.object({ completado: z.boolean() });
export type CompletadoInput = z.infer<typeof completadoSchema>;

// Comentario opcional del criterio (autor y fecha de edición se generan automáticamente).
export const comentarioSchema = z.object({ comentario: optionalText(2000) });
export type ComentarioInput = z.infer<typeof comentarioSchema>;
