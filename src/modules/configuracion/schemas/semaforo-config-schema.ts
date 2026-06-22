import { z } from "zod";

/**
 * Validación del umbral del semáforo: entero estrictamente entre 0 y 100, para
 * evitar huecos/solapes y valores imposibles (0 dejaría todo "próximo"; ≥100 no
 * dejaría banda "próximo"). El máximo por asesor se valida aparte (> 0).
 */
export const semaforoConfigSchema = z.object({
  umbralProximoPorcentaje: z.coerce
    .number({ message: "El umbral debe ser un número." })
    .int("El umbral debe ser un entero.")
    .min(1, "El umbral debe ser mayor que 0.")
    .max(99, "El umbral debe ser menor que 100."),
});

export type SemaforoConfigInput = z.infer<typeof semaforoConfigSchema>;
