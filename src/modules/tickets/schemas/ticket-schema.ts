import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).optional();

export const crearTicketSchema = z.object({
  colegioId: z.string().trim().min(1, "Colegio obligatorio."),
  asunto: z.string().trim().min(1, "El asunto es obligatorio.").max(200),
  descripcion: optionalText(4000),
  categoriaId: z.string().trim().min(1, "La categoría es obligatoria."),
  prioridadId: z.string().trim().min(1, "La prioridad es obligatoria."),
});
export type CrearTicketInput = z.infer<typeof crearTicketSchema>;

export const asignarSchema = z.object({ asignadoUserId: z.string().trim().min(1, "Selecciona un responsable.") });
export const resolverSchema = z.object({
  nota: z.string().trim().min(1, "La nota de resolución es obligatoria.").max(4000),
  urlExterna: z.string().trim().url("URL inválida.").optional(),
});
export const comentarSchema = z.object({ comentario: z.string().trim().min(1, "El comentario es obligatorio.").max(4000) });
export const cambiarPrioridadSchema = z.object({ prioridadId: z.string().trim().min(1) });
export const cambiarCategoriaSchema = z.object({ categoriaId: z.string().trim().min(1) });
export const reabrirSchema = z.object({ motivo: z.string().trim().min(3, "El motivo de reapertura es obligatorio.").max(2000) });
