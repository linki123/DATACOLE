import { z } from "zod";

export const PRIORIDADES_ACTIVIDAD = ["BAJA", "MEDIA", "ALTA"] as const;
export const ESTADOS_ASIGNACION = ["PENDIENTE", "REALIZADA", "CANCELADA", "REPROGRAMADA"] as const;

/** Creación de una actividad/pendiente del calendario. Fechas como ISO string (se parsean en servicio). */
export const crearActividadSchema = z.object({
  titulo: z.string().trim().min(1, "El título es obligatorio.").max(200),
  descripcion: z.string().trim().max(2000).optional(),
  colegioId: z.string().trim().min(1).optional(),
  prioridad: z.enum(PRIORIDADES_ACTIVIDAD).default("MEDIA"),
  ubicacionEnlace: z.string().trim().max(500).optional(),
  recordatorioMinutos: z.coerce.number().int().min(0).max(40_320).optional(),
  fechaProgramada: z.string().min(1, "La fecha es obligatoria."),
  fin: z.string().optional(),
  // Asignación normalizada (no CSV). Vacío = se asigna al creador.
  asignadosUserIds: z.array(z.string().min(1)).default([]),
  asignarATodos: z.boolean().default(false),
  planInduccionIds: z.array(z.string().min(1)).default([]),
});
export type CrearActividadInput = z.infer<typeof crearActividadSchema>;

export const actualizarActividadSchema = crearActividadSchema.omit({ asignadosUserIds: true, asignarATodos: true });
export type ActualizarActividadInput = z.infer<typeof actualizarActividadSchema>;

export const reprogramarActividadSchema = z.object({
  id: z.string().min(1),
  fechaNueva: z.string().min(1, "La nueva fecha es obligatoria."),
});

export const estadoAsignacionSchema = z.object({
  actividadId: z.string().min(1),
  estado: z.enum(ESTADOS_ASIGNACION),
});
