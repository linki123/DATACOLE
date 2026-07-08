export type { EstadoReunion } from "@/generated/prisma/client";
import type { EstadoReunion } from "@/generated/prisma/client";

export type ReunionListItem = {
  id: string;
  fecha: Date;
  asunto: string;
  estado: EstadoReunion;
  modalidadNombre: string | null;
  proximaFecha: Date | null;
};

export type ParticipanteUsuario = { id: string; userId: string; nombre: string; activo: boolean };
export type ParticipanteContacto = { id: string; contactoId: string; nombre: string };

export type AcuerdoEnReunion = {
  id: string;
  descripcion: string;
  estado: "PENDIENTE" | "EN_PROGRESO" | "CUMPLIDO" | "CANCELADO";
  responsableUserId: string | null;
  responsableNombre: string | null;
  fechaLimite: Date | null;
};

export type ReunionDetail = {
  id: string;
  colegioId: string;
  colegioNombre: string;
  fecha: Date;
  asunto: string;
  descripcion: string | null;
  estado: EstadoReunion;
  resultado: string | null;
  ubicacionEnlace: string | null;
  proximaFecha: Date | null;
  modalidadId: string | null;
  modalidadNombre: string | null;
  responsableUserId: string | null;
  responsableNombre: string | null;
  participantesUsuarios: ParticipanteUsuario[];
  participantesContactos: ParticipanteContacto[];
  acuerdos: AcuerdoEnReunion[];
};
