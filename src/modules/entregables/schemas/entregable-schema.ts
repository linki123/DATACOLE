import { z } from "zod";

const optUrl = z
  .string()
  .trim()
  .max(2000)
  .url("URL inválida.")
  .optional()
  .or(z.literal("").transform(() => undefined));

export const entregableSchema = z.object({
  tipo: z.enum(["VIDEO", "MANUAL", "GUIA", "REPORTE", "OTRO"]),
  titulo: z.string().trim().min(1, "El título es obligatorio.").max(200),
  descripcion: z.string().trim().max(2000).optional(),
  moduloId: z.string().trim().min(1).optional(),
  colegioId: z.string().trim().min(1).optional(),
  url: optUrl,
  evidenciaUrl: optUrl,
  estado: z.enum(["BORRADOR", "PUBLICADO", "ARCHIVADO"]).default("PUBLICADO"),
});

export type EntregableInput = z.infer<typeof entregableSchema>;
