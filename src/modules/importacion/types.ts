export type ModoImport = "parcial" | "todo_o_nada";
export type DuplicadoEstrategia = "rechazar" | "omitir" | "actualizar";

export type AccionFila = "crear" | "actualizar" | "omitir" | "error";
export type NivelFila = "valida" | "advertencia" | "error";

export type AsesorEstado = "ok" | "inexistente" | "inactivo" | "no_asesor" | "sin_perfil" | "sobre_limite";

export type FilaPreview = {
  fila: number; // número de fila de datos (1-based, sin contar la cabecera)
  codigo: string | null;
  nombre: string;
  accion: AccionFila;
  nivel: NivelFila;
  mensajes: string[];
  asesorIdentificador: string | null;
  asesorEstado: AsesorEstado | null;
};

export type ImportacionPreview = {
  totalFilas: number;
  validas: number;
  advertencias: number;
  errores: number;
  nuevos: number;
  actualizar: number;
  omitir: number;
  asesoresEncontrados: number;
  asesoresInexistentes: number;
  asesoresSobreLimite: number;
  filas: FilaPreview[];
};

export type EstadoResultado = "creado" | "actualizado" | "omitido" | "fallido";

export type ResultadoFila = {
  fila: number;
  colegio: string;
  codigo: string | null;
  estado: EstadoResultado;
  mensaje: string;
  accion: string;
};

export type ImportacionResultado = {
  totalProcesado: number;
  creados: number;
  actualizados: number;
  omitidos: number;
  fallidos: number;
  asignacionesCreadas: number;
  planesCreados: number;
  filas: ResultadoFila[];
};
