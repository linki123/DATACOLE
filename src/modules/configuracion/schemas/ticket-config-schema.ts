import { z } from "zod";

const codeSchema = z
  .string()
  .trim()
  .min(1, "El código es obligatorio.")
  .max(40)
  .regex(/^[A-Z][A-Z0-9_]*$/, "Usa MAYÚSCULAS, dígitos y guion bajo (debe iniciar con letra).");

const orden = z.coerce.number().int().min(0).max(9999);
const activo = z.coerce.boolean();

export const categoriaCreateSchema = z.object({ code: codeSchema, nombre: z.string().trim().min(1).max(80), orden, activo });
export const categoriaUpdateSchema = categoriaCreateSchema.omit({ code: true });
export type CategoriaCreateInput = z.infer<typeof categoriaCreateSchema>;
export type CategoriaUpdateInput = z.infer<typeof categoriaUpdateSchema>;

export const prioridadCreateSchema = z.object({
  code: codeSchema,
  nombre: z.string().trim().min(1).max(80),
  nivel: z.coerce.number().int().min(0).max(100),
  orden,
  activo,
});
export const prioridadUpdateSchema = prioridadCreateSchema.omit({ code: true });
export type PrioridadCreateInput = z.infer<typeof prioridadCreateSchema>;
export type PrioridadUpdateInput = z.infer<typeof prioridadUpdateSchema>;

const optionalId = z.string().trim().optional();
const horasOpcional = z.coerce.number().int().min(1).max(100000).optional();

// `proximoAVencerHoras` debe ser >= 0 y menor que el objetivo de resolución (no "por vencer" al crear).
const slaBase = z.object({
  code: codeSchema,
  nombre: z.string().trim().min(1).max(120),
  categoriaId: optionalId,
  prioridadId: optionalId,
  primeraRespuestaHoras: horasOpcional,
  resolucionHoras: z.coerce.number().int().min(1, "El objetivo de resolución debe ser al menos 1 hora.").max(100000),
  proximoAVencerHoras: z.coerce.number().int().min(0).max(100000),
  orden,
  activo,
});
type SlaCheck = { resolucionHoras: number; proximoAVencerHoras: number; primeraRespuestaHoras?: number };
function checkSla(val: SlaCheck, ctx: z.RefinementCtx): void {
  if (val.proximoAVencerHoras >= val.resolucionHoras) {
    ctx.addIssue({ code: "custom", path: ["proximoAVencerHoras"], message: "Debe ser menor que el objetivo de resolución." });
  }
  if (val.primeraRespuestaHoras !== undefined && val.proximoAVencerHoras >= val.primeraRespuestaHoras) {
    ctx.addIssue({ code: "custom", path: ["proximoAVencerHoras"], message: "Debe ser menor que el objetivo de primera respuesta." });
  }
}
export const slaCreateSchema = slaBase.superRefine(checkSla);
export const slaUpdateSchema = slaBase.omit({ code: true }).superRefine(checkSla);
export type SlaCreateInput = z.infer<typeof slaCreateSchema>;
export type SlaUpdateInput = z.infer<typeof slaUpdateSchema>;
