export type ColegioListItem = {
  id: string;
  codigo: string | null;
  nombre: string;
  ciudad: string | null;
  activo: boolean;
  estado: { code: string; nombre: string } | null;
};

export type ColegioDetail = {
  id: string;
  codigo: string | null;
  nombre: string;
  urlInstancia: string | null;
  estadoId: string | null;
  estado: { id: string; nombre: string; activo: boolean } | null;
  contactoPrincipal: string | null;
  telefono: string | null;
  email: string | null;
  ciudad: string | null;
  distrito: string | null;
  observaciones: string | null;
  activo: boolean;
  deletedAt: Date | null;
  asesorActual: { asesorProfileId: string; userId: string; name: string; username: string } | null;
};

export type ColegioAsignable = { id: string; nombre: string };

export type ColegioListFilters = {
  search?: string;
  estadoId?: string;
  ciudad?: string;
  activo?: boolean;
};
