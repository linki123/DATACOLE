import { neutralizarFormula } from "@/modules/reportes/generadores/sanitize";

/** Construye un CSV seguro (neutraliza fórmulas y escapa comillas/comas/saltos). */
export function construirCsv(headers: string[], filas: (string | number | null)[][]): string {
  const escapar = (v: string | number | null): string => {
    if (v === null || v === undefined) return "";
    const s = typeof v === "string" ? neutralizarFormula(v) : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lineas = [headers.map(escapar).join(","), ...filas.map((f) => f.map(escapar).join(","))];
  return "﻿" + lineas.join("\r\n"); // BOM para Excel
}
