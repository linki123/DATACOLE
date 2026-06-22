export type ContactoListItem = {
  id: string;
  nombres: string;
  apellidos: string;
  cargo: string | null;
  telefono: string | null;
  email: string | null;
  tipoContactoId: string | null;
  tipoContactoNombre: string | null;
  esPrincipal: boolean;
  observaciones: string | null;
  activo: boolean;
};
