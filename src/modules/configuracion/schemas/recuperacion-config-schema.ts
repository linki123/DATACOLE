import { z } from "zod";

const codeSchema = z
  .string()
  .trim()
  .min(1, "El código es obligatorio.")
  .max(40)
  .regex(/^[A-Z][A-Z0-9_]*$/, "Usa MAYÚSCULAS, dígitos y guion bajo (debe iniciar con letra).");

const orden = z.coerce.number().int().min(0).max(9999);
const activo = z.coerce.boolean();
const optionalText = (max: number) => z.string().trim().max(max).optional();

// ---- Inducciones ----
export const induccionCreateSchema = z.object({
  code: codeSchema,
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(160),
  descripcion: optionalText(500),
  orden,
  activo,
});
export const induccionUpdateSchema = induccionCreateSchema.omit({ code: true });
export type InduccionCreateInput = z.infer<typeof induccionCreateSchema>;
export type InduccionUpdateInput = z.infer<typeof induccionUpdateSchema>;

// ---- Tareas plantilla ----
export const tareaInduccionCreateSchema = z.object({
  induccionId: z.string().trim().min(1, "Selecciona una inducción."),
  titulo: z.string().trim().min(1, "El título es obligatorio.").max(200),
  descripcion: optionalText(1000),
  peso: z.coerce.number().int().min(1, "El peso debe ser al menos 1.").max(1000),
  orden,
});
export const tareaInduccionUpdateSchema = tareaInduccionCreateSchema.omit({ induccionId: true });
export type TareaInduccionCreateInput = z.infer<typeof tareaInduccionCreateSchema>;
export type TareaInduccionUpdateInput = z.infer<typeof tareaInduccionUpdateSchema>;

// ---- Estados de tarea ----
export const estadoTareaCreateSchema = z.object({
  code: codeSchema,
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(60),
  orden,
  activo,
});
export const estadoTareaUpdateSchema = estadoTareaCreateSchema.omit({ code: true });
export type EstadoTareaCreateInput = z.infer<typeof estadoTareaCreateSchema>;
export type EstadoTareaUpdateInput = z.infer<typeof estadoTareaUpdateSchema>;
