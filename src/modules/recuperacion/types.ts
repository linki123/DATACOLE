import type { EstadoPlan } from "@/modules/recuperacion/estados";

export type EvidenciaItem = {
  id: string;
  nombre: string;
  tipoMime: string;
  tamanoBytes: number;
  tareaId: string | null;
  createdAt: Date;
};

export type TareaItem = {
  id: string;
  titulo: string;
  descripcion: string | null;
  orden: number;
  peso: number;
  estadoTareaId: string | null;
  estadoTareaNombre: string | null;
  responsableUserId: string | null;
  responsableNombre: string | null;
  acuerdos: string | null;
  proximaAccion: string | null;
  proximaFecha: Date | null;
  avance: number;
  observaciones: string | null;
  evidencias: EvidenciaItem[];
};

export type InduccionInstanciaItem = {
  id: string;
  code: string;
  nombre: string;
  orden: number;
  peso: number;
  progreso: number;
  tareas: TareaItem[];
};

export type PlanDetail = {
  id: string;
  colegioId: string;
  colegioNombre: string;
  diagnosticoId: string;
  diagnosticoNivelCode: string | null;
  diagnosticoNivelNombre: string | null;
  estado: EstadoPlan;
  responsableUserId: string | null;
  responsableNombre: string | null;
  objetivo: string | null;
  fechaInicio: Date;
  fechaObjetivo: Date | null;
  observaciones: string | null;
  progreso: number;
  cerradoAt: Date | null;
  canceladoAt: Date | null;
  inducciones: InduccionInstanciaItem[];
  evidenciasPlan: EvidenciaItem[];
};

export type PlanListItem = {
  id: string;
  estado: EstadoPlan;
  progreso: number;
  fechaInicio: Date;
  diagnosticoNivelCode: string | null;
  diagnosticoNivelNombre: string | null;
};
