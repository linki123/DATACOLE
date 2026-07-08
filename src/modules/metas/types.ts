import type { EstadoMeta, MetaAlcance, MetaPeriodicidad, MetaTipoMedicion } from "@/generated/prisma/client";

export type { EstadoMeta, MetaAlcance, MetaPeriodicidad, MetaTipoMedicion };

/** Configuración de una meta (valores Decimal convertidos a number|null). */
export type MetaConfig = {
  id: string;
  code: string;
  nombre: string;
  descripcion: string | null;
  periodicidad: MetaPeriodicidad;
  tipoMedicion: MetaTipoMedicion;
  unidad: string | null;
  valorMinimo: number | null;
  valorObjetivo: number | null;
  valorMaximo: number | null;
  alcance: MetaAlcance;
  rolCode: string | null;
  metricaCode: string;
  orden: number;
  activa: boolean;
};

/** Fila del reporte de metas (configuración + resultado calculado). */
export type MetaFilaReporte = {
  code: string;
  nombre: string;
  periodicidad: MetaPeriodicidad;
  tipoMedicion: MetaTipoMedicion;
  unidad: string | null;
  valorMinimo: number | null;
  valorObjetivo: number | null;
  valorMaximo: number | null;
  resultado: number | null;
  porcentaje: number | null;
  diferencia: number | null;
  estado: EstadoMeta;
  metricaCode: string;
  disponible: boolean; // false = fuente en construcción
  periodoInicio: Date;
  periodoFin: Date;
};

export type MetaResumen = {
  cumplidas: number;
  enProgreso: number;
  enRiesgo: number;
  noCumplidas: number;
  sinDatos: number;
  noAplica: number;
  cumplimientoPromedio: number | null; // % promedio de las metas con porcentaje
};
