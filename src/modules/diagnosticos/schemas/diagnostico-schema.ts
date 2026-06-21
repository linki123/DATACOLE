import { z } from "zod";

export const crearDiagnosticoSchema = z.object({
  colegioId: z.string().trim().min(1, "Colegio obligatorio."),
});
export type CrearDiagnosticoInput = z.infer<typeof crearDiagnosticoSchema>;

export const respuestasSchema = z.object({
  respuestas: z
    .array(
      z.object({
        criterioCode: z.string().trim().min(1),
        calificacionCode: z.string().trim().min(1),
      }),
    )
    .min(1, "Debes responder al menos un criterio para guardar."),
});
export type RespuestasInput = z.infer<typeof respuestasSchema>;
