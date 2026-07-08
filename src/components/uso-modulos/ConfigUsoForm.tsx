"use client";

import { useActionState, useEffect } from "react";
import { Alert } from "@/components/ui/Alert";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { fieldControlClass } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/Toast";
import { actualizarConfigUsoAction } from "@/modules/uso-modulos/actions/uso-modulo-actions";
import type { ActionResult } from "@/types";

type Config = { umbralBajoUso: number; porcentajeMinAdopcion: number; variacionIncremento: number; variacionReduccion: number; maxBytes: number; maxFilas: number };

const CAMPOS: { name: keyof Config; label: string; ayuda: string; min: number; max: number; step?: string }[] = [
  { name: "umbralBajoUso", label: "Umbral de bajo uso (operaciones)", ayuda: "Un colegio con cantidad de uso por debajo de este valor se considera de bajo uso.", min: 0, max: 1000000 },
  { name: "porcentajeMinAdopcion", label: "Adopción mínima (%)", ayuda: "Porcentaje mínimo para considerar adoptado un módulo.", min: 0, max: 100, step: "0.1" },
  { name: "variacionIncremento", label: "Variación mínima incremento (%)", ayuda: "Variación al alza vs. el mes anterior para contar como incremento.", min: 0, max: 1000, step: "0.1" },
  { name: "variacionReduccion", label: "Variación mínima reducción (%)", ayuda: "Variación a la baja vs. el mes anterior para contar como reducción.", min: 0, max: 1000, step: "0.1" },
  { name: "maxBytes", label: "Tamaño máximo de archivo (bytes)", ayuda: "Límite de tamaño para las importaciones.", min: 1024, max: 52428800 },
  { name: "maxFilas", label: "Filas máximas por importación", ayuda: "Máximo de filas admitidas en un archivo.", min: 1, max: 100000 },
];

export function ConfigUsoForm({ config }: { config: Config }) {
  const [state, action] = useActionState<ActionResult | undefined, FormData>(actualizarConfigUsoAction, undefined);
  const { toast } = useToast();
  useEffect(() => {
    if (state?.ok) toast({ variant: "success", title: "Configuración guardada" });
    else if (state && !state.ok) toast({ variant: "error", title: state.error.message });
  }, [state, toast]);
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {CAMPOS.map((c) => (
          <label key={c.name} className="text-sm">
            <span className="block font-medium text-foreground">{c.label}</span>
            <span className="block text-xs text-muted">{c.ayuda}</span>
            <input name={c.name} type="number" min={c.min} max={c.max} step={c.step ?? "1"} defaultValue={config[c.name]} required className={`${fieldControlClass} mt-1 block w-full`} />
          </label>
        ))}
      </div>
      <div><SubmitButton pendingText="Guardando…">Guardar configuración</SubmitButton></div>
      {state && !state.ok ? <Alert variant="error">{state.error.message}</Alert> : null}
    </form>
  );
}
