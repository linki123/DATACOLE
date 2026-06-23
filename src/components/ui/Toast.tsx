"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { CircleCheck, CircleAlert, Info, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastVariant = "success" | "error" | "warning" | "info";
type Toast = { id: number; title: string; description?: string; variant: ToastVariant };

type ToastContextValue = { toast: (t: Omit<Toast, "id">) => void };
const ToastContext = createContext<ToastContextValue | null>(null);

/** Hook para emitir toasts desde cualquier Client Component bajo el proveedor. */
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast debe usarse dentro de <ToastProvider>.");
  return ctx;
}

const ESTILO: Record<ToastVariant, { icon: typeof CircleCheck; clase: string }> = {
  success: { icon: CircleCheck, clase: "border-emerald-200 dark:border-emerald-900/60" },
  error: { icon: CircleAlert, clase: "border-red-200 dark:border-red-900/60" },
  warning: { icon: TriangleAlert, clase: "border-amber-200 dark:border-amber-900/60" },
  info: { icon: Info, clase: "border-primary-200 dark:border-primary-900/60" },
};
const ICONO_COLOR: Record<ToastVariant, string> = {
  success: "text-emerald-600 dark:text-emerald-400",
  error: "text-red-600 dark:text-red-400",
  warning: "text-amber-600 dark:text-amber-400",
  info: "text-primary-600 dark:text-primary-300",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);

  const remove = useCallback((id: number) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);
  const toast = useCallback((t: Omit<Toast, "id">) => {
    seq.current += 1;
    const id = seq.current;
    setToasts((prev) => [...prev, { ...t, id }]);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(92vw,22rem)] flex-col gap-2" aria-live="polite" aria-relevant="additions">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onClose={() => remove(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  const { icon: Icon, clase } = ESTILO[toast.variant];
  useEffect(() => {
    const timer = setTimeout(onClose, 4500);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div role="status" className={cn("animate-slide-in pointer-events-auto flex items-start gap-3 rounded-lg border bg-surface p-3 shadow-pop", clase)}>
      <Icon className={cn("mt-0.5 size-5 shrink-0", ICONO_COLOR[toast.variant])} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{toast.title}</p>
        {toast.description ? <p className="mt-0.5 text-xs text-muted">{toast.description}</p> : null}
      </div>
      <button type="button" onClick={onClose} aria-label="Cerrar notificación" className="rounded p-0.5 text-muted hover:text-foreground focus-ring">
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
