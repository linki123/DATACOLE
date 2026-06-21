import type { NivelCarga } from "@/modules/asignaciones/semaforo";

export type CargaAsesor = {
  asesorProfileId: string;
  userId: string;
  name: string;
  username: string;
  usados: number;
  max: number;
  nivel: NivelCarga;
};

export type ColegioAsignado = {
  asignacionId: string;
  colegioId: string;
  nombre: string;
  ciudad: string | null;
  estado: string | null;
};

export type AsesorActual = {
  asesorProfileId: string;
  userId: string;
  name: string;
  username: string;
};
