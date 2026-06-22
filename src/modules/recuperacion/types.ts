import type { EstadoPlan } from "@/modules/recuperacion/estados";
import type { EstadoInduccion } from "@/modules/recuperacion/induccion-estado";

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
  diagnosticoId: string | null;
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

// --- Matriz de seguimiento (vista consolidada) ---

/** Celda de una inducción dentro de un plan (progreso persistido + estado consciente del reporte). */
export type MatrizCeldaInduccion = {
  code: string;
  planInduccionId: string;
  progreso: number;
  estado: EstadoInduccion;
};

/** Resumen de una inducción para el stepper/ficha del detalle. */
export type InduccionResumen = {
  id: string;
  code: string;
  nombre: string;
  progreso: number;
  estado: EstadoInduccion;
  proximaFecha: Date | null;
  tareasCompletadas: number;
  tareasTotal: number;
};

/** Tarjetas de resumen del plan (avance general + conteos por estado de inducción). */
export type PlanResumen = {
  avanceGeneral: number;
  completadas: number;
  enProceso: number;
  pendientes: number;
  vencidas: number;
};

export type MatrizFila = {
  planId: string;
  colegioId: string;
  colegioNombre: string;
  estado: EstadoPlan;
  progreso: number;
  responsableUserId: string | null;
  responsableNombre: string | null;
  fechaObjetivo: Date | null;
  diagnosticoNivelNombre: string | null;
  proximaFecha: Date | null;
  proximaAccion: string | null;
  atrasado: boolean; // plan vigente con fecha objetivo pasada y progreso < 100
  /** progreso por code de inducción presente en el plan; ausente = "No agregada". */
  celdas: Record<string, MatrizCeldaInduccion>;
};

export type MatrizColumnaInduccion = { id: string; code: string; nombre: string };

export type AvanceFiltro = "sin_iniciar" | "en_progreso" | "completada" | "vencida";

export type MatrizFiltros = {
  q?: string;
  colegioId?: string;
  asesorProfileId?: string;
  estadoPlan?: EstadoPlan;
  avance?: AvanceFiltro;
  induccionId?: string;
  atrasados?: boolean;
  hastaProxima?: Date;
};

export type MatrizSortField = "colegio" | "progreso";
