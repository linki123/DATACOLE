import { z } from "zod";

const codeSchema = z
  .string()
  .trim()
  .min(1, "El código es obligatorio.")
  .max(40)
  .regex(/^[A-Z][A-Z0-9_]*$/, "Usa MAYÚSCULAS, dígitos y guion bajo (debe iniciar con letra).");

const orden = z.coerce.number().int().min(0).max(9999);
const activo = z.coerce.boolean();

export const tipoContactoCreateSchema = z.object({
  code: codeSchema,
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(80),
  orden,
  activo,
});
export const tipoContactoUpdateSchema = tipoContactoCreateSchema.omit({ code: true });
export type TipoContactoCreateInput = z.infer<typeof tipoContactoCreateSchema>;
export type TipoContactoUpdateInput = z.infer<typeof tipoContactoUpdateSchema>;

export const modalidadCreateSchema = z.object({
  code: codeSchema,
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(80),
  requiereUbicacion: z.coerce.boolean(),
  orden,
  activo,
});
export const modalidadUpdateSchema = modalidadCreateSchema.omit({ code: true });
export type ModalidadCreateInput = z.infer<typeof modalidadCreateSchema>;
export type ModalidadUpdateInput = z.infer<typeof modalidadUpdateSchema>;
