import type { EscalaItem, RangoItem } from "@/modules/diagnosticos/calculo";

export type DiagnosticoEstado = "BORRADOR" | "FINALIZADO";

export type DiagnosticoDetalleItem = {
  id: string;
  moduloCode: string;
  moduloNombre: string;
  criterioCode: string;
  criterioNombre: string;
  orden: number;
  pesoCriterio: number;
  calificacionCode: string | null;
  calificacionEtiqueta: string | null;
  valorCalificacion: number | null;
  aporte: number | null;
};

export type DiagnosticoResultado = {
  puntajeObtenido: number;
  puntajeMaximo: number;
  porcentaje: number;
  nivelCode: string | null;
  nivelNombre: string | null;
};

export type DiagnosticoDetail = {
  id: string;
  colegioId: string;
  colegioNombre: string;
  estado: DiagnosticoEstado;
  /** Escala congelada al crear el borrador. */
  escala: EscalaItem[];
  detalles: DiagnosticoDetalleItem[];
  resultado: DiagnosticoResultado | null;
  rangosSnapshot: RangoItem[] | null;
  observaciones: string | null;
  createdAt: Date;
  finalizadoAt: Date | null;
  respondidos: number;
  total: number;
};

export type DiagnosticoListItem = {
  id: string;
  estado: DiagnosticoEstado;
  porcentaje: number | null;
  nivelCode: string | null;
  nivelNombre: string | null;
  createdAt: Date;
  finalizadoAt: Date | null;
};
