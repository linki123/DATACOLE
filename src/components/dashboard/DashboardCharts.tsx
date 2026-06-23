"use client";

import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Conteo } from "@/modules/dashboard/types";

// Paleta de marca DATACOLE: turquesa, naranja, verde, rojo, petróleo, gris.
const COLORS = ["#0ea49d", "#f97316", "#16a34a", "#dc2626", "#2f6770", "#64748b"];

/** Resumen textual accesible (no depende solo del color). */
function ResumenValores({ datos }: { datos: Conteo[] }) {
  if (datos.length === 0) return <p className="text-xs text-muted">Sin datos.</p>;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {datos.map((d) => (
        <li key={d.etiqueta}>
          <span className="font-medium text-foreground">{d.etiqueta}:</span> {d.total}
        </li>
      ))}
    </ul>
  );
}

/** Estado vacío del gráfico (evita renderizar Recharts sin datos → sin avisos de tamaño). */
function SinDatos() {
  return (
    <div className="flex h-56 w-full items-center justify-center rounded-md bg-surface-muted text-sm text-muted">
      Sin datos para mostrar.
    </div>
  );
}

export function GraficoBarras({ titulo, datos }: { titulo: string; datos: Conteo[] }) {
  const data = datos.map((d) => ({ name: d.etiqueta, value: d.total }));
  return (
    <figure className="surface-card flex flex-col gap-2 p-4">
      <figcaption className="text-sm font-medium text-foreground">{titulo}</figcaption>
      {data.length === 0 ? (
        <SinDatos />
      ) : (
        <div className="h-56 w-full min-w-0" role="img" aria-label={`${titulo}: ${datos.map((d) => `${d.etiqueta} ${d.total}`).join(", ")}`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="value" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <ResumenValores datos={datos} />
    </figure>
  );
}

export function GraficoTorta({ titulo, datos }: { titulo: string; datos: Conteo[] }) {
  const data = datos.map((d) => ({ name: d.etiqueta, value: d.total }));
  return (
    <figure className="surface-card flex flex-col gap-2 p-4">
      <figcaption className="text-sm font-medium text-foreground">{titulo}</figcaption>
      {data.length === 0 ? (
        <SinDatos />
      ) : (
        <div className="h-56 w-full min-w-0" role="img" aria-label={`${titulo}: ${datos.map((d) => `${d.etiqueta} ${d.total}`).join(", ")}`}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="name" outerRadius={80} label>
                {data.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Legend />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
      <ResumenValores datos={datos} />
    </figure>
  );
}
