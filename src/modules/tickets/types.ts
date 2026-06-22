import type { EstadoTicket } from "@/modules/tickets/estados";
import type { EstadoSla, EvaluacionSla, SlaSnapshot } from "@/modules/tickets/sla";

export type TicketListItem = {
  id: string;
  asunto: string;
  estado: EstadoTicket;
  colegioId: string;
  colegioNombre: string;
  categoriaNombre: string | null;
  prioridadNombre: string | null;
  asignadoNombre: string | null;
  fechaLimite: Date;
  fechaResolucion: Date | null;
  createdAt: Date;
  slaResolucion: EstadoSla;
};

export type TicketEventoItem = {
  id: string;
  tipo: string;
  autorNombre: string | null;
  comentario: string | null;
  createdAt: Date;
};

export type TicketAdjuntoItem = {
  id: string;
  tipo: string;
  nombre: string;
  tipoMime: string | null;
  urlExterna: string | null;
  createdAt: Date;
};

export type TicketDetail = {
  id: string;
  colegioId: string;
  colegioNombre: string;
  acuerdoId: string | null;
  asunto: string;
  descripcion: string | null;
  estado: EstadoTicket;
  categoriaId: string | null;
  categoriaNombre: string | null;
  prioridadId: string | null;
  prioridadNombre: string | null;
  asignadoUserId: string | null;
  asignadoNombre: string | null;
  creadoPorNombre: string | null;
  resueltoPorNombre: string | null;
  cerradoPorNombre: string | null;
  fechaAsignacion: Date | null;
  fechaPrimeraRespuesta: Date | null;
  fechaResolucion: Date | null;
  fechaCierre: Date | null;
  fechaCancelacion: Date | null;
  fechaLimite: Date;
  fechaLimitePrimeraRespuesta: Date | null;
  snapshot: SlaSnapshot;
  sla: EvaluacionSla;
  createdAt: Date;
  eventos: TicketEventoItem[];
  adjuntos: TicketAdjuntoItem[];
};
