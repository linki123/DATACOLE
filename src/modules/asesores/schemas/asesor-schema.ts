import { z } from "zod";

/**
 * Valor por defecto de colegios asignables al crear un asesor nuevo. Se aplica de
 * forma explícita en `createProfile` (fuente de verdad a nivel de aplicación); el
 * `@default` del modelo Prisma se mantiene alineado para futuras migraciones.
 */
export const MAX_COLEGIOS_DEFAULT = 60;

/** Tope defensivo para el límite configurable por asesor (evita valores absurdos). */
export const MAX_COLEGIOS_LIMITE = 500;

/** Validación del límite de colegios editable por asesor (entero entre 1 y el tope). */
export const actualizarMaxColegiosSchema = z.object({
  maxColegios: z
    .number()
    .int("Debe ser un número entero.")
    .min(1, "El mínimo es 1 colegio.")
    .max(MAX_COLEGIOS_LIMITE, `El máximo permitido es ${MAX_COLEGIOS_LIMITE}.`),
});

export type ActualizarMaxColegiosInput = z.infer<typeof actualizarMaxColegiosSchema>;
