import { z } from "zod";

/**
 * Esquemas de la configuración del diagnóstico (Fase 4). Los `code` son estables:
 * se fijan al crear y no se editan después (no aparecen en los esquemas de update).
 */

const codeSchema = z
  .string()
  .trim()
  .min(1, "El código es obligatorio.")
  .max(40)
  .regex(/^[A-Z][A-Z0-9_]*$/, "Usa MAYÚSCULAS, dígitos y guion bajo (debe iniciar con letra).");

const orden = z.coerce.number().int().min(0).max(9999);
const activo = z.coerce.boolean();
const optionalText = (max: number) => z.string().trim().max(max).optional();

// ---------- Calificaciones ----------
export const calificacionCreateSchema = z.object({
  code: codeSchema,
  etiqueta: z.string().trim().min(1, "La etiqueta es obligatoria.").max(60),
  valor: z.coerce.number().int().min(0, "El valor no puede ser negativo.").max(1000),
  orden,
  activo,
});
export const calificacionUpdateSchema = calificacionCreateSchema.omit({ code: true });
export type CalificacionCreateInput = z.infer<typeof calificacionCreateSchema>;
export type CalificacionUpdateInput = z.infer<typeof calificacionUpdateSchema>;

// ---------- Módulos ----------
export const moduloCreateSchema = z.object({
  code: codeSchema,
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(120),
  descripcion: optionalText(500),
  orden,
  activo,
});
export const moduloUpdateSchema = moduloCreateSchema.omit({ code: true });
export type ModuloCreateInput = z.infer<typeof moduloCreateSchema>;
export type ModuloUpdateInput = z.infer<typeof moduloUpdateSchema>;

// ---------- Criterios ----------
export const criterioCreateSchema = z.object({
  code: codeSchema,
  moduloId: z.string().trim().min(1, "Selecciona un módulo."),
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(160),
  descripcion: optionalText(500),
  peso: z.coerce.number().int().min(1, "El peso debe ser al menos 1.").max(1000),
  orden,
  activo,
});
export const criterioUpdateSchema = criterioCreateSchema.omit({ code: true });
export type CriterioCreateInput = z.infer<typeof criterioCreateSchema>;
export type CriterioUpdateInput = z.infer<typeof criterioUpdateSchema>;

// ---------- Rangos de salud ----------
const porcentaje = z.coerce.number().min(0, "Mínimo 0.").max(100, "Máximo 100.");

export const rangoCreateSchema = z.object({
  code: codeSchema,
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(60),
  min: porcentaje,
  max: porcentaje,
  orden,
});
export type RangoCreateInput = z.infer<typeof rangoCreateSchema>;

// Guardado en bloque: el conjunto de rangos se valida como un todo (continuidad).
export const rangoBulkRowSchema = z.object({
  id: z.string().trim().min(1),
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(60),
  min: porcentaje,
  max: porcentaje,
  orden,
  activo,
});
export const rangoBulkSchema = z.object({ rangos: z.array(rangoBulkRowSchema).min(1) });
export type RangoBulkInput = z.infer<typeof rangoBulkSchema>;
