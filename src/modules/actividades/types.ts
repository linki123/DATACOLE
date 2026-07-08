import type { EstadoActividad, PrioridadActividad } from "@/generated/prisma/client";

export type { EstadoActividad, PrioridadActividad };

export type ActividadAsignacionItem = {
  id: string;
  userId: string;
  userNombre: string;
  estado: EstadoActividad;
  completadaAt: Date | null;
};

export type ActividadDetalle = {
  id: string;
  titulo: string;
  descripcion: string | null;
  colegioId: string | null;
  colegioNombre: string | null;
  prioridad: PrioridadActividad;
  ubicacionEnlace: string | null;
  recordatorioMinutos: number | null;
  fechaProgramada: Date;
  fin: Date | null;
  fechaProgramadaAnterior: Date | null;
  creadorUserId: string;
  asignaciones: ActividadAsignacionItem[];
  inducciones: { planInduccionId: string; nombre: string }[];
};
