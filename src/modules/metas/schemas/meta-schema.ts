import { z } from "zod";

const periodicidad = z.enum(["DIARIA", "SEMANAL", "MENSUAL"]);
const tipoMedicion = z.enum(["CANTIDAD", "RANGO", "PORCENTAJE", "CUMPLIMIENTO_BOOLEANO", "ENTREGABLE", "INDICADOR"]);
const alcance = z.enum(["GLOBAL", "ROL", "EQUIPO", "ASESOR"]);
const optNum = z
  .union([z.string(), z.number()])
  .optional()
  .transform((v) => {
    if (v === undefined || v === "") return null;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : null;
  });

/** Configuración de una meta. El `code` y `metricaCode` se validan contra el registro cerrado en el servicio. */
export const metaSchema = z.object({
  code: z.string().trim().min(1).max(60).regex(/^[A-Z0-9_]+$/, "Use MAYÚSCULAS, números y guion bajo."),
  nombre: z.string().trim().min(1).max(160),
  descripcion: z.string().trim().max(500).optional(),
  periodicidad,
  tipoMedicion,
  unidad: z.string().trim().max(40).optional(),
  valorMinimo: optNum,
  valorObjetivo: optNum,
  valorMaximo: optNum,
  alcance: alcance.default("ROL"),
  rolCode: z.string().trim().max(40).optional(),
  metricaCode: z.string().trim().min(1).max(60),
  orden: z.coerce.number().int().min(0).default(0),
  activa: z.coerce.boolean().default(true),
});

export type MetaInput = z.infer<typeof metaSchema>;

/** En edición no se cambia `code` ni `metricaCode` (estables). */
export const metaUpdateSchema = metaSchema.omit({ code: true, metricaCode: true });
export type MetaUpdateInput = z.infer<typeof metaUpdateSchema>;
