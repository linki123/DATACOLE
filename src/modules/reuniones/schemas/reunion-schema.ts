import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).optional();

export const reunionCreateSchema = z.object({
  colegioId: z.string().trim().min(1),
  modalidadId: z.string().trim().min(1, "La modalidad es obligatoria."),
  responsableUserId: z.string().trim().optional(),
  fecha: z.string().trim().min(1, "La fecha es obligatoria."),
  asunto: z.string().trim().min(1, "El asunto es obligatorio.").max(200),
  descripcion: optionalText(2000),
  ubicacionEnlace: optionalText(500),
  proximaFecha: z.string().trim().max(40).optional(),
});
export type ReunionCreateInput = z.infer<typeof reunionCreateSchema>;

export const reunionUpdateSchema = reunionCreateSchema.omit({ colegioId: true });
export type ReunionUpdateInput = z.infer<typeof reunionUpdateSchema>;

export const realizarReunionSchema = z.object({
  resultado: z.string().trim().min(1, "El resultado es obligatorio.").max(4000),
  proximaFecha: z.string().trim().max(40).optional(),
});
export type RealizarReunionInput = z.infer<typeof realizarReunionSchema>;
