import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { fieldControlClass } from "@/components/ui/FormField";
import { Pagination } from "@/components/ui/Pagination";
import { cn } from "@/lib/utils";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import type { ListParamValue } from "@/lib/url";
import { descartarAlertaAction, marcarLeidaAction, marcarTodasLeidasAction } from "@/modules/alertas/actions/alerta-actions";
import { getCentroAlertas } from "@/modules/alertas/services/alerta-service";
import type { AlertaFiltros, EstadoPersonalAlerta, Severidad } from "@/modules/alertas/repositories/alerta-repository";
import { TIPO_ALERTA_LABEL, TIPOS_ALERTA, type TipoAlerta } from "@/modules/alertas/tipos";

export const metadata: Metadata = { title: "Notificaciones | Sistema de Gestión de Colegios" };

const ESTADOS: EstadoPersonalAlerta[] = ["NO_LEIDA", "LEIDA", "DESCARTADA"];
const SEVERIDADES: Severidad[] = ["INFO", "ADVERTENCIA", "CRITICA"];
const SEV_CLASS: Record<Severidad, string> = {
  INFO: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  ADVERTENCIA: "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  CRITICA: "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300",
};

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}

export default async function AlertasPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "notificaciones.ver")) return <AccessDenied />;

  const sp = await searchParams;
  const estadoRaw = one(sp.estadoPersonal);
  const tipoRaw = one(sp.tipo);
  const sevRaw = one(sp.severidad);
  const filtros: AlertaFiltros = {
    estadoPersonal: (ESTADOS as string[]).includes(estadoRaw) ? (estadoRaw as EstadoPersonalAlerta) : undefined,
    tipo: (TIPOS_ALERTA as string[]).includes(tipoRaw) ? (tipoRaw as TipoAlerta) : undefined,
    severidad: (SEVERIDADES as string[]).includes(sevRaw) ? (sevRaw as Severidad) : undefined,
  };
  const page = Number.parseInt(one(sp.page) || "1", 10) || 1;
  const result = await getCentroAlertas({ filtros, pagination: { page } });
  const params: Record<string, ListParamValue> = { estadoPersonal: filtros.estadoPersonal, tipo: filtros.tipo, severidad: filtros.severidad };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Notificaciones</h1>
        <ConfirmSubmit action={marcarTodasLeidasAction} label="Marcar todas como leídas" variant="default" />
      </div>

      <form className="flex flex-wrap items-end gap-2" method="get">
        <label className="text-xs">Estado
          <select name="estadoPersonal" defaultValue={filtros.estadoPersonal ?? ""} className={`${fieldControlClass} block w-36`}>
            <option value="">Todas</option>
            <option value="NO_LEIDA">No leídas</option>
            <option value="LEIDA">Leídas</option>
            <option value="DESCARTADA">Descartadas</option>
          </select>
        </label>
        <label className="text-xs">Tipo
          <select name="tipo" defaultValue={filtros.tipo ?? ""} className={`${fieldControlClass} block w-56`}>
            <option value="">Todos</option>
            {TIPOS_ALERTA.map((t) => <option key={t} value={t}>{TIPO_ALERTA_LABEL[t]}</option>)}
          </select>
        </label>
        <label className="text-xs">Severidad
          <select name="severidad" defaultValue={filtros.severidad ?? ""} className={`${fieldControlClass} block w-36`}>
            <option value="">Todas</option>
            {SEVERIDADES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <button type="submit" className="rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Filtrar</button>
      </form>

      {result.items.length === 0 ? (
        <p className="text-sm text-zinc-500">No hay notificaciones que coincidan.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {result.items.map((a) => (
            <li
              key={a.destinatarioId}
              className={cn(
                "flex flex-col gap-2 rounded-md border p-3",
                a.estadoPersonal === "NO_LEIDA" ? "border-zinc-300 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900/40" : "border-zinc-200 dark:border-zinc-800",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm">
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", SEV_CLASS[a.severidad])}>{a.severidad}</span>
                  <span className="font-medium">{a.titulo}</span>
                  {a.estadoAlerta === "RESUELTA" ? <span className="text-xs text-zinc-500">(resuelta)</span> : null}
                </span>
                <span className="text-xs text-zinc-500">{a.detectadaEn.toLocaleString("es")}</span>
              </div>
              <p className="text-sm text-zinc-700 dark:text-zinc-300">{a.descripcion}</p>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                {a.enlace ? <Link href={a.enlace} className="underline">Ir a la entidad</Link> : null}
                {a.estadoPersonal === "NO_LEIDA" ? <ConfirmSubmit action={marcarLeidaAction} hidden={{ alertaId: a.alertaId }} label="Marcar leída" variant="default" /> : null}
                {a.estadoPersonal !== "DESCARTADA" ? <ConfirmSubmit action={descartarAlertaAction} hidden={{ alertaId: a.alertaId }} label="Descartar" variant="danger" /> : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pagination basePath="/alertas" params={params} page={result.page} totalPages={result.totalPages} hasPrevious={result.hasPreviousPage} hasNext={result.hasNextPage} total={result.total} />
    </div>
  );
}
