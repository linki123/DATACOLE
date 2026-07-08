"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { HistorialPunto } from "@/modules/diagnosticos/services/diagnostico-service";

/** Tooltip con porcentaje y nivel de la revisión. */
function ChartTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: HistorialPunto }> }) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-md border border-app-border bg-surface px-3 py-2 text-xs shadow-sm">
      <p className="font-medium text-foreground">{p.etiqueta}</p>
      <p className="text-muted">Adopción: <span className="font-semibold text-foreground">{p.porcentaje.toFixed(2)}%</span></p>
      <p className="text-muted">Nivel: <span className="font-medium text-foreground">{p.nivelNombre ?? "—"}</span></p>
    </div>
  );
}

/**
 * Evolución del porcentaje de adopción a lo largo de las revisiones finalizadas.
 * Un único gráfico de línea, responsive, con estado vacío y resumen accesible.
 */
export function EvolucionDiagnosticoChart({ serie }: { serie: HistorialPunto[] }) {
  if (serie.length === 0) {
    return (
      <div className="flex h-64 w-full items-center justify-center rounded-md bg-surface-muted text-sm text-muted">
        Aún no hay diagnósticos finalizados para graficar.
      </div>
    );
  }
  const data = serie.map((p) => ({ ...p, name: p.etiqueta }));
  return (
    <div className="flex flex-col gap-2">
      <div
        className="h-64 w-full min-w-0"
        role="img"
        aria-label={`Evolución de la adopción: ${serie.map((p) => `${p.etiqueta} ${p.porcentaje.toFixed(0)}%`).join(", ")}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" width={44} />
            <Tooltip content={<ChartTooltip />} />
            <Line type="monotone" dataKey="porcentaje" stroke="#0ea49d" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
