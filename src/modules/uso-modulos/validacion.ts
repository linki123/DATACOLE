import type { FilaUsoCruda } from "@/modules/uso-modulos/parser";

export type FilaValida = {
  colegioId: string;
  moduloId: string;
  moduloCode: string;
  moduloNombre: string;
  anio: number;
  mes: number;
  cantidadUso: number;
  porcentajeUso: number | null;
  usuariosActivos: number | null;
  totalUsuarios: number | null;
  observacion: string | null;
};
export type ErrorFila = { fila: number; columna: string | null; valor: string | null; codigo: string; mensaje: string };
export type ResultadoFila = { fila: number; estado: "VALIDA" | "INVALIDA"; datos: FilaValida | null; errores: ErrorFila[] };

export type CatalogoUso = {
  colegios: Map<string, string>; // codigo_colegio → colegioId
  modulos: Map<string, { id: string; nombre: string }>; // code → módulo
  periodoEsperado?: { anio: number; mes: number };
};

function parsePeriodo(s: string): { anio: number; mes: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  if (mes < 1 || mes > 12 || anio < 2000 || anio > 2100) return null;
  return { anio, mes };
}
function intNoNeg(s: string | undefined): number | null {
  if (s === undefined || s === "") return null;
  const n = Number(s);
  return Number.isInteger(n) && n >= 0 ? n : NaN as unknown as number; // NaN señala inválido
}

/** Valida UNA fila contra el catálogo (puro y testeable). No toca la BD. */
export function validarFilaUso(fila: FilaUsoCruda, ctx: CatalogoUso): ResultadoFila {
  const errores: ErrorFila[] = [];
  const add = (columna: string | null, valor: string | null, codigo: string, mensaje: string) => errores.push({ fila: fila._fila, columna, valor, codigo, mensaje });

  const codCol = (fila.codigo_colegio ?? "").trim();
  const colegioId = codCol ? ctx.colegios.get(codCol) : undefined;
  if (!codCol) add("codigo_colegio", null, "REQUERIDO", "El código de colegio es obligatorio.");
  else if (!colegioId) add("codigo_colegio", codCol, "COLEGIO_NO_EXISTE", "No existe un colegio con ese código.");

  const codMod = (fila.codigo_modulo ?? "").trim();
  const modulo = codMod ? ctx.modulos.get(codMod) : undefined;
  if (!codMod) add("codigo_modulo", null, "REQUERIDO", "El código de módulo es obligatorio.");
  else if (!modulo) add("codigo_modulo", codMod, "MODULO_NO_EXISTE", "No existe un módulo con ese código.");

  const periodoStr = (fila.periodo ?? "").trim();
  const periodo = parsePeriodo(periodoStr);
  if (!periodoStr) add("periodo", null, "REQUERIDO", "El periodo es obligatorio (YYYY-MM).");
  else if (!periodo) add("periodo", periodoStr, "PERIODO_INVALIDO", "Formato de periodo inválido (use YYYY-MM).");
  else if (ctx.periodoEsperado && (periodo.anio !== ctx.periodoEsperado.anio || periodo.mes !== ctx.periodoEsperado.mes)) {
    add("periodo", periodoStr, "PERIODO_DISTINTO", "El periodo de la fila no coincide con el periodo de la importación.");
  }

  const cantidad = intNoNeg(fila.cantidad_uso);
  if (fila.cantidad_uso === undefined || fila.cantidad_uso === "") add("cantidad_uso", null, "REQUERIDO", "La cantidad de uso es obligatoria.");
  else if (Number.isNaN(cantidad)) add("cantidad_uso", fila.cantidad_uso, "CANTIDAD_INVALIDA", "La cantidad de uso debe ser un entero ≥ 0.");

  const porcentaje = fila.porcentaje_uso !== undefined && fila.porcentaje_uso !== "" ? Number(fila.porcentaje_uso) : null;
  if (porcentaje !== null && (Number.isNaN(porcentaje) || porcentaje < 0 || porcentaje > 100)) add("porcentaje_uso", fila.porcentaje_uso ?? null, "PORCENTAJE_INVALIDO", "El porcentaje debe estar entre 0 y 100.");

  const activos = intNoNeg(fila.usuarios_activos);
  if (fila.usuarios_activos !== undefined && fila.usuarios_activos !== "" && Number.isNaN(activos)) add("usuarios_activos", fila.usuarios_activos, "VALOR_INVALIDO", "Usuarios activos debe ser un entero ≥ 0.");
  const total = intNoNeg(fila.total_usuarios);
  if (fila.total_usuarios !== undefined && fila.total_usuarios !== "" && Number.isNaN(total)) add("total_usuarios", fila.total_usuarios, "VALOR_INVALIDO", "Total de usuarios debe ser un entero ≥ 0.");
  if (activos !== null && total !== null && !Number.isNaN(activos) && !Number.isNaN(total) && activos > total) {
    add("usuarios_activos", String(activos), "ACTIVOS_MAYOR_TOTAL", "Usuarios activos no puede superar el total de usuarios.");
  }

  const observacion = (fila.observacion ?? "").trim();
  if (observacion.length > 500) add("observacion", null, "OBSERVACION_LARGA", "La observación supera 500 caracteres.");

  if (errores.length > 0 || !colegioId || !modulo || !periodo || cantidad === null || Number.isNaN(cantidad)) {
    return { fila: fila._fila, estado: "INVALIDA", datos: null, errores };
  }
  return {
    fila: fila._fila,
    estado: "VALIDA",
    datos: {
      colegioId, moduloId: modulo.id, moduloCode: codMod, moduloNombre: modulo.nombre,
      anio: periodo.anio, mes: periodo.mes, cantidadUso: cantidad,
      porcentajeUso: porcentaje, usuariosActivos: activos !== null && !Number.isNaN(activos) ? activos : null, totalUsuarios: total !== null && !Number.isNaN(total) ? total : null,
      observacion: observacion || null,
    },
    errores: [],
  };
}

export function periodoRango(anio: number, mes: number): { inicio: Date; fin: Date } {
  return { inicio: new Date(Date.UTC(anio, mes - 1, 1)), fin: new Date(Date.UTC(anio, mes, 1)) };
}
