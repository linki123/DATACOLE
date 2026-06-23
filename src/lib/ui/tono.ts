import type { Tono } from "@/lib/progress";

/**
 * Clases Tailwind semánticas reutilizables por tono. Fuente ÚNICA para evitar
 * duplicar mapas de color en cada componente. Paleta funcional del sistema:
 * azul=info/acción · verde=completado/activo · ámbar=advertencia/en progreso ·
 * rojo=crítico/vencido · gris=pendiente/neutral. Nunca depender solo del color:
 * acompañar siempre con texto/icono/etiqueta.
 */

/** Fondo suave + texto (chips, iconos de KPI). `azul` = turquesa de marca (info/acción). */
export const TONO_SOFT: Record<Tono, string> = {
  gris: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  rojo: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300",
  ambar: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  verde: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  azul: "bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-200",
};

/** Solo texto con color semántico. */
export const TONO_TEXT: Record<Tono, string> = {
  gris: "text-zinc-600 dark:text-zinc-400",
  rojo: "text-red-700 dark:text-red-400",
  ambar: "text-amber-700 dark:text-amber-400",
  verde: "text-emerald-700 dark:text-emerald-400",
  azul: "text-primary-700 dark:text-primary-300",
};

/** Borde con color semántico. */
export const TONO_BORDER: Record<Tono, string> = {
  gris: "border-zinc-200 dark:border-zinc-800",
  rojo: "border-red-200 dark:border-red-900/50",
  ambar: "border-amber-200 dark:border-amber-900/50",
  verde: "border-emerald-200 dark:border-emerald-900/50",
  azul: "border-primary-200 dark:border-primary-900/50",
};

/** Píldora completa (borde + fondo + texto), para badges con icono + etiqueta. */
export const TONO_PILL: Record<Tono, string> = {
  gris: "border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300",
  rojo: "border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300",
  ambar: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300",
  verde: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300",
  azul: "border-primary-200 bg-primary-50 text-primary-700 dark:border-primary-900/50 dark:bg-primary-900/30 dark:text-primary-200",
};
