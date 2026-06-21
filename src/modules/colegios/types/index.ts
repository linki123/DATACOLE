export type ColegioListItem = {
  id: string;
  nombre: string;
  ciudad: string | null;
  activo: boolean;
  estado: { code: string; nombre: string } | null;
};

export type ColegioDetail = {
  id: string;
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
};

export type ColegioListFilters = {
  search?: string;
  estadoId?: string;
  ciudad?: string;
  activo?: boolean;
};
