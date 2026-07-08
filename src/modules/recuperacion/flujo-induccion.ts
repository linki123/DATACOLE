/**
 * Flujo operativo de una inducción: Reunión → Reporte → Completada.
 * Función PURA y testeable que, a partir del estado real (reunión, reporte y avance de
 * tareas), deriva la ETAPA y la ÚNICA siguiente acción lógica. No cierra planes ni
 * completa tareas automáticamente.
 */
export type EtapaFlujo =
  | "POR_AGENDAR"
  | "REUNION_PROGRAMADA"
  | "REUNION_CONFIRMADA"
  | "POR_REPORTAR"
  | "TAREAS_PENDIENTES"
  | "COMPLETADA";

export type SiguienteAccion =
  | "AGENDAR_REUNION"
  | "CONFIRMAR_O_REPROGRAMAR"
  | "REGISTRAR_REALIZACION"
  | "COMPLETAR_REPORTE"
  | "CONTINUAR_TAREAS"
  | "NINGUNA";

export type FlujoInput = {
  /** Estado de la reunión vigente (no cancelada) más relevante; null si no hay. */
  reunionEstado: "PROGRAMADA" | "CONFIRMADA" | "REALIZADA" | "REPROGRAMADA" | null;
  /** Hay al menos una reunión REALIZADA. */
  reunionRealizada: boolean;
  /** Existe un reporte de cierre con evidencia mínima válida. */
  reporteCompleto: boolean;
  progresoTareas: number; // 0..100
  /** Próxima fecha comprometida (de la reunión); para marcar vencimiento. */
  proximaFecha: Date | null;
};

export type FlujoResultado = {
  etapa: EtapaFlujo;
  siguiente: SiguienteAccion;
  vencida: boolean;
};

export function evaluarFlujoInduccion(input: FlujoInput, ahora: Date): FlujoResultado {
  const vencida =
    input.proximaFecha !== null &&
    input.proximaFecha.getTime() < ahora.getTime() &&
    !(input.reporteCompleto && input.progresoTareas >= 100);

  const r = (etapa: EtapaFlujo, siguiente: SiguienteAccion): FlujoResultado => ({ etapa, siguiente, vencida });

  if (input.reporteCompleto && input.progresoTareas >= 100) return r("COMPLETADA", "NINGUNA");
  if (input.reporteCompleto && input.progresoTareas < 100) return r("TAREAS_PENDIENTES", "CONTINUAR_TAREAS");
  if (input.reunionRealizada) return r("POR_REPORTAR", "COMPLETAR_REPORTE");
  if (input.reunionEstado === "CONFIRMADA") return r("REUNION_CONFIRMADA", "REGISTRAR_REALIZACION");
  if (input.reunionEstado === "PROGRAMADA" || input.reunionEstado === "REPROGRAMADA") return r("REUNION_PROGRAMADA", "CONFIRMAR_O_REPROGRAMAR");
  return r("POR_AGENDAR", "AGENDAR_REUNION");
}

export const SIGUIENTE_ACCION_LABEL: Record<SiguienteAccion, string> = {
  AGENDAR_REUNION: "Agendar reunión",
  CONFIRMAR_O_REPROGRAMAR: "Confirmar o reprogramar",
  REGISTRAR_REALIZACION: "Registrar realización",
  COMPLETAR_REPORTE: "Completar reporte",
  CONTINUAR_TAREAS: "Continuar tareas",
  NINGUNA: "Inducción completada",
};

/** Etapas del stepper Reunión → Reporte → Completada y si la etapa está cubierta. */
export function pasosFlujo(etapa: EtapaFlujo): { reunion: boolean; reporte: boolean; completada: boolean } {
  const orden: EtapaFlujo[] = ["POR_AGENDAR", "REUNION_PROGRAMADA", "REUNION_CONFIRMADA", "POR_REPORTAR", "TAREAS_PENDIENTES", "COMPLETADA"];
  const i = orden.indexOf(etapa);
  return {
    reunion: i >= orden.indexOf("POR_REPORTAR"), // reunión realizada
    reporte: i >= orden.indexOf("TAREAS_PENDIENTES"), // reporte de cierre hecho
    completada: etapa === "COMPLETADA",
  };
}
