import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Target, CircleCheck, Clock, TriangleAlert, CircleX } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { fieldControlClass } from "@/components/ui/FormField";
import { MetaEstadoBadge } from "@/components/metas/MetaEstadoBadge";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getOpcionesAsesores, getReporteMetas } from "@/modules/metas/services/meta-report-service";
import { getRevisionesEquipoDia } from "@/modules/diagnosticos/services/revision-service";
import type { MetaPeriodicidad } from "@/modules/metas/types";

export const metadata: Metadata = { title: "Metas | DATACOLE" };

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}
function periodicidadDe(v: string): MetaPeriodicidad {
  return v === "SEMANAL" || v === "MENSUAL" ? v : "DIARIA";
}

export default async function MetasPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "metas.ver")) return <AccessDenied />;

  const sp = await searchParams;
  const periodicidad = periodicidadDe(one(sp.periodicidad));
  const fechaStr = one(sp.fecha);
  const fecha = fechaStr && !Number.isNaN(new Date(fechaStr).getTime()) ? new Date(fechaStr) : new Date();
  const asesorProfileId = one(sp.asesorProfileId) || undefined;

  const esGlobal = hasPermission(user, "metas.ver_global");
  const [reporte, asesores, equipo] = await Promise.all([
    getReporteMetas({ periodicidad, fecha, asesorProfileId }),
    getOpcionesAsesores(user),
    esGlobal ? getRevisionesEquipoDia(fecha) : Promise.resolve(null),
  ]);
  const { resumen, filas } = reporte;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={Target}
        title="Metas y cumplimiento"
        description={reporte.alcanceGlobal ? "Vista global de cumplimiento (todos los asesores)." : `Cumplimiento de ${reporte.asesorNombre ?? "tus metas"}.`}
      />

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Cumplidas" value={resumen.cumplidas} icon={CircleCheck} tono="verde" />
        <StatCard label="En progreso" value={resumen.enProgreso} icon={Clock} tono="ambar" />
        <StatCard label="En riesgo" value={resumen.enRiesgo} icon={TriangleAlert} tono="ambar" />
        <StatCard label="No cumplidas" value={resumen.noCumplidas} icon={CircleX} tono={resumen.noCumplidas > 0 ? "rojo" : "verde"} />
        <StatCard label="Cumplimiento prom." value={resumen.cumplimientoPromedio === null ? "—" : `${resumen.cumplimientoPromedio}%`} icon={Target} tono="azul" />
      </section>

      <SectionCard title="Filtros">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="text-xs text-muted">Periodicidad
            <select name="periodicidad" defaultValue={periodicidad} className={`${fieldControlClass} mt-1 block w-40`}>
              <option value="DIARIA">Diaria</option>
              <option value="SEMANAL">Semanal</option>
              <option value="MENSUAL">Mensual</option>
            </select>
          </label>
          <label className="text-xs text-muted">Fecha de corte
            <input name="fecha" type="date" defaultValue={fechaStr || undefined} className={`${fieldControlClass} mt-1 block w-44`} />
          </label>
          {asesores.length > 0 ? (
            <label className="text-xs text-muted">Asesor
              <select name="asesorProfileId" defaultValue={asesorProfileId ?? ""} className={`${fieldControlClass} mt-1 block w-52`}>
                <option value="">Global (todos)</option>
                {asesores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
            </label>
          ) : null}
          <Button type="submit" variant="primary">Aplicar</Button>
        </form>
      </SectionCard>

      {filas.length === 0 ? (
        <EmptyState title="Sin metas para este periodo" description="No hay metas activas que apliquen al alcance y periodicidad seleccionados." />
      ) : (
        <div className="surface-card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-surface-muted text-left text-xs uppercase text-muted">
              <tr>
                <th className="px-3 py-2">Meta</th>
                <th className="px-3 py-2">Objetivo</th>
                <th className="px-3 py-2">Resultado</th>
                <th className="px-3 py-2">Diferencia</th>
                <th className="px-3 py-2">Estado</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.code} className="border-t border-app-border">
                  <td className="px-3 py-2">
                    <span className="font-medium text-foreground">{f.nombre}</span>
                    <span className="block text-xs text-muted">{f.unidad ?? ""}</span>
                  </td>
                  <td className="px-3 py-2 tabular-nums text-muted">
                    {f.tipoMedicion === "RANGO" ? `${f.valorMinimo ?? "—"}–${f.valorMaximo ?? "—"}` : f.valorObjetivo ?? "—"}
                  </td>
                  <td className="px-3 py-2 tabular-nums font-medium text-foreground">{f.resultado ?? "—"}</td>
                  <td className="px-3 py-2 tabular-nums text-muted">{f.diferencia ?? "—"}</td>
                  <td className="px-3 py-2"><MetaEstadoBadge estado={f.estado} porcentaje={f.porcentaje} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {equipo ? (
        <SectionCard
          title="Revisiones por asesor (del día)"
          description={`Por asesor y fecha: reuniones agendadas y colegios distintos revisados, con cumplimiento frente a ${equipo.objetivoReuniones} y ${equipo.objetivoRevisiones}.`}
        >
          {equipo.filas.length === 0 ? (
            <EmptyState title="Sin asesores" description="No hay asesores activos para mostrar." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-muted text-left text-xs uppercase text-muted">
                  <tr>
                    <th className="px-3 py-2">Asesor</th>
                    <th className="px-3 py-2">Reuniones agendadas</th>
                    <th className="px-3 py-2">Colegios revisados</th>
                    <th className="px-3 py-2">Sin cambios</th>
                    <th className="px-3 py-2">Con cambios</th>
                    <th className="px-3 py-2">Cumplimiento</th>
                  </tr>
                </thead>
                <tbody>
                  {equipo.filas.map((a) => (
                    <tr key={a.asesorProfileId} className="border-t border-app-border">
                      <td className="px-3 py-2 font-medium text-foreground">{a.nombre}</td>
                      <td className="px-3 py-2 tabular-nums">{a.reunionesAgendadas} <span className="text-muted">/ {equipo.objetivoReuniones}</span></td>
                      <td className="px-3 py-2 tabular-nums">{a.colegiosRevisados} <span className="text-muted">/ {equipo.objetivoRevisiones}</span></td>
                      <td className="px-3 py-2 tabular-nums text-muted">{a.sinCambios}</td>
                      <td className="px-3 py-2 tabular-nums text-muted">{a.conCambios}</td>
                      <td className="px-3 py-2">
                        <span className="flex flex-wrap gap-1">
                          <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${a.cumpleReuniones ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300" : "border-zinc-300 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"}`}>Reuniones {a.cumpleReuniones ? "✓" : "—"}</span>
                          <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${a.cumpleRevisiones ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300" : "border-zinc-300 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"}`}>Revisiones {a.cumpleRevisiones ? "✓" : "—"}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      ) : null}
    </div>
  );
}
