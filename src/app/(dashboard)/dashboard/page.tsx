import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = {
  title: "Panel | Sistema de Gestión de Colegios",
};

/**
 * Página de fundación del área interna. Demuestra el shell base en uso real.
 * No es el Dashboard BI (Fase 9); aún no expone datos ni módulos.
 */
export default function DashboardHomePage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Panel
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Fundación del sistema. Los módulos se habilitarán en las próximas fases.
        </p>
      </div>
      <EmptyState
        title="Sin contenido todavía"
        description="Esta área alojará el tablero de control. Aún no hay datos ni módulos disponibles en esta fase."
      />
    </div>
  );
}
