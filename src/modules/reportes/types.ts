/** Tipos de reporte soportados (Fase 10). */
export const REPORTE_TIPOS = ["colegios", "diagnosticos", "recuperacion", "crm", "tickets", "ejecutivo"] as const;
export type ReporteTipo = (typeof REPORTE_TIPOS)[number];

export const REPORTE_FORMATOS = ["pdf", "xlsx"] as const;
export type ReporteFormato = (typeof REPORTE_FORMATOS)[number];

export const REPORTE_LABEL: Record<ReporteTipo, string> = {
  colegios: "Colegios",
  diagnosticos: "Diagnósticos",
  recuperacion: "Recuperación",
  crm: "CRM (contactos, reuniones, acuerdos)",
  tickets: "Tickets y SLA",
  ejecutivo: "Ejecutivo",
};

export type CeldaValor = string | number | null;
export type ReporteColumna = { key: string; header: string };
export type ReporteTabla = {
  titulo: string;
  columnas: ReporteColumna[];
  filas: Array<Record<string, CeldaValor>>;
  /** Nota opcional (p. ej. aviso de límite o alcance) mostrada bajo el título. */
  nota?: string;
};

/** Representación neutral de un reporte; los generadores (PDF/XLSX) la renderizan. */
export type Reporte = {
  tipo: ReporteTipo;
  titulo: string;
  generadoEn: Date;
  alcance: string;
  tablas: ReporteTabla[];
};

export function isReporteTipo(v: string): v is ReporteTipo {
  return (REPORTE_TIPOS as readonly string[]).includes(v);
}
export function isReporteFormato(v: string): v is ReporteFormato {
  return (REPORTE_FORMATOS as readonly string[]).includes(v);
}
