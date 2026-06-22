/** Filtros del dashboard (sincronizados con la URL). Las fechas se manejan en UTC. */
export type DashboardFiltros = {
  desde?: Date;
  hasta?: Date;
  colegioId?: string;
  asesorProfileId?: string;
  ciudad?: string;
  estadoColegioId?: string;
  nivelCode?: string;
  estadoTicket?: string;
  prioridadId?: string;
};

/** Alcance resuelto en servidor: `colegioIds = null` ⇒ global; arreglo ⇒ restringido (puede ser []). */
export type Alcance = { global: boolean; colegioIds: string[] | null };

export type Conteo = { etiqueta: string; total: number };

export type DashboardData = {
  alcanceGlobal: boolean;
  // Estado actual
  colegios: { activos: number; asignados: number; sinAsignar: number; porEstado: Conteo[]; porCiudad: Conteo[] };
  diagnostico: { distribucionNivelActual: Conteo[]; sinDiagnostico: number; borradores: number; finalizadosPeriodo: number };
  recuperacion: { activos: number; cerrados: number; cancelados: number; progresoPromedio: number; atrasados: number; tareasVencidas: number };
  crm: { reunionesProgramadas: number; reunionesRealizadasPeriodo: number; reunionesProximas: number; acuerdosPendientes: number; acuerdosVencidos: number; contactosPrincipalesFaltantes: number };
  tickets: {
    porEstado: Conteo[];
    sinResponsable: number;
    vencidos: number;
    cumplimientoResolucion: { cumplidos: number; total: number };
    cumplimientoPrimeraRespuesta: { cumplidos: number; total: number };
    promedioResolucionHoras: number | null;
    promedioPrimeraRespuestaHoras: number | null;
  };
};
