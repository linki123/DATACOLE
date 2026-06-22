"use client";

import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Conteo } from "@/modules/dashboard/types";

const COLORS = ["#0ea5e9", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6", "#64748b"];

/** Resumen textual accesible (no depende solo del color). */
function ResumenValores({ datos }: { datos: Conteo[] }) {
  if (datos.length === 0) return <p className="text-xs text-zinc-500">Sin datos.</p>;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
      {datos.map((d) => (
        <li key={d.etiqueta}>
          <span className="font-medium">{d.etiqueta}:</span> {d.total}
        </li>
      ))}
    </ul>
  );
}

export function GraficoBarras({ titulo, datos }: { titulo: string; datos: Conteo[] }) {
  const data = datos.map((d) => ({ name: d.etiqueta, value: d.total }));
  return (
    <figure className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <figcaption className="text-sm font-medium">{titulo}</figcaption>
      <div className="h-56 w-full" role="img" aria-label={`${titulo}: ${datos.map((d) => `${d.etiqueta} ${d.total}`).join(", ")}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="value" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ResumenValores datos={datos} />
    </figure>
  );
}

export function GraficoTorta({ titulo, datos }: { titulo: string; datos: Conteo[] }) {
  const data = datos.map((d) => ({ name: d.etiqueta, value: d.total }));
  return (
    <figure className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <figcaption className="text-sm font-medium">{titulo}</figcaption>
      <div className="h-56 w-full" role="img" aria-label={`${titulo}: ${datos.map((d) => `${d.etiqueta} ${d.total}`).join(", ")}`}>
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
      <ResumenValores datos={datos} />
    </figure>
  );
}
