import { z } from "zod";

/** `code` estable: mayúsculas, números y guion bajo. Solo se fija al crear. */
const codeSchema = z
  .string()
  .trim()
  .min(2, "El código es obligatorio.")
  .max(40, "El código es demasiado largo.")
  .regex(/^[A-Z][A-Z0-9_]*$/, "Usa MAYÚSCULAS, números y guion bajo (empieza por letra).");

const nombreSchema = z.string().trim().min(2, "El nombre es obligatorio.").max(80, "El nombre es demasiado largo.");
const descripcionSchema = z
  .string()
  .trim()
  .max(300, "La descripción es demasiado larga.")
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null));
const ordenSchema = z.coerce.number().int("El orden debe ser entero.").min(0, "El orden no puede ser negativo.").max(9999);

export const createEstadoColegioSchema = z.object({
  code: codeSchema,
  nombre: nombreSchema,
  descripcion: descripcionSchema,
  orden: ordenSchema,
});

export const updateEstadoColegioSchema = z.object({
  id: z.string().min(1),
  nombre: nombreSchema,
  descripcion: descripcionSchema,
  orden: ordenSchema,
  activo: z.coerce.boolean(),
});

export type CreateEstadoColegioInput = z.infer<typeof createEstadoColegioSchema>;
export type UpdateEstadoColegioInput = z.infer<typeof updateEstadoColegioSchema>;
