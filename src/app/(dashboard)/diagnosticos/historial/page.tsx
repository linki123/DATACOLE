import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { History, ArrowUpRight, ArrowDownRight, Minus } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { fieldControlClass } from "@/components/ui/FormField";
import { buttonClasses } from "@/components/ui/Button";
import { NivelBadge } from "@/components/diagnosticos/NivelBadge";
import { EvolucionDiagnosticoChart } from "@/components/diagnosticos/EvolucionDiagnosticoChart";
import { NotFoundError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getDiagnosticoFiltrosOpciones, getHistorialDiagnosticos, type HistorialDiagnostico } from "@/modules/diagnosticos/services/diagnostico-service";

export const metadata: Metadata = { title: "Historial de diagnósticos | DATACOLE" };

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}
function parseFecha(v: string, endOfDay = false): Date | undefined {
  if (!v) return undefined;
  const d = new Date(`${v}T${endOfDay ? "23:59:59.999" : "00:00:00"}`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export default async function HistorialDiagnosticosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "diagnosticos.ver")) return <AccessDenied />;

  const sp = await searchParams;
  const colegioId = one(sp.colegioId);
  const asesorProfileId = one(sp.asesorProfileId);
  const desdeRaw = one(sp.desde);
  const hastaRaw = one(sp.hasta);

  const opciones = await getDiagnosticoFiltrosOpciones(asesorProfileId || undefined);

  let historial: HistorialDiagnostico | null = null;
  let errorColegio = false;
  if (colegioId) {
    try {
      historial = await getHistorialDiagnosticos(colegioId, { desde: parseFecha(desdeRaw), hasta: parseFecha(hastaRaw, true) });
    } catch (error) {
      if (error instanceof NotFoundError) errorColegio = true;
      else throw error;
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={History}
        title="Historial de diagnósticos"
        description="Evolución de la adopción tecnológica por colegio: revisiones, niveles y cambios."
        actions={<Link href="/diagnosticos" className="text-sm text-muted underline">Volver</Link>}
      />

      <SectionCard title="Filtros" description="Elige un colegio para ver su evolución.">
        <form method="get" className="flex flex-wrap items-end gap-3">
          {opciones.global ? (
            <label className="flex flex-col gap-1 text-xs font-medium text-muted">
              Asesor
              <select name="asesorProfileId" defaultValue={asesorProfileId} className={`${fieldControlClass} w-48`}>
                <option value="">Todos</option>
                {opciones.asesores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
            </label>
          ) : null}
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Colegio
            <select name="colegioId" defaultValue={colegioId} className={`${fieldControlClass} w-56`}>
              <option value="">— Elige un colegio —</option>
              {opciones.colegios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Desde
            <input type="date" name="desde" defaultValue={desdeRaw} className={`${fieldControlClass} w-40`} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Hasta
            <input type="date" name="hasta" defaultValue={hastaRaw} className={`${fieldControlClass} w-40`} />
          </label>
          <button type="submit" className={buttonClasses("secondary")}>Aplicar</button>
        </form>
      </SectionCard>

      {errorColegio ? (
        <EmptyState title="Colegio no disponible" description="El colegio seleccionado no existe o no tienes acceso a él." />
      ) : !historial ? (
        <EmptyState icon={<History className="size-8" />} title="Elige un colegio" description="Selecciona un colegio en los filtros para ver su historial de diagnósticos y su evolución." />
      ) : (
        <HistorialContenido historial={historial} />
      )}
    </div>
  );
}

function HistorialContenido({ historial }: { historial: HistorialDiagnostico }) {
  if (historial.items.length === 0) {
    return (
      <EmptyState
        icon={<History className="size-8" />}
        title={`Sin diagnósticos finalizados en ${historial.colegioNombre}`}
        description="No hay revisiones finalizadas para el rango seleccionado. Realiza y finaliza un diagnóstico para empezar a ver la evolución."
      />
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <SectionCard title={`Evolución · ${historial.colegioNombre}`} description="Porcentaje de adopción por revisión finalizada.">
        <EvolucionDiagnosticoChart serie={historial.serie} />
      </SectionCard>

      <SectionCard title="Revisiones" description="De la más reciente a la más antigua.">
        {/* Escritorio: tabla */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-app-border text-xs uppercase text-muted">
              <tr>
                <th className="px-3 py-2">Fecha</th>
                <th className="px-3 py-2">Autor</th>
                <th className="px-3 py-2">%</th>
                <th className="px-3 py-2">Nivel</th>
                <th className="px-3 py-2">Cambios</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {historial.items.map((it) => (
                <tr key={it.id} className="border-b border-app-border/60">
                  <td className="px-3 py-2">{it.fecha ? it.fecha.toLocaleDateString("es") : "—"}</td>
                  <td className="px-3 py-2">{it.autorNombre ?? "—"}</td>
                  <td className="px-3 py-2 font-medium">{it.porcentaje !== null ? `${it.porcentaje.toFixed(2)}%` : "—"}</td>
                  <td className="px-3 py-2"><NivelBadge code={it.nivelCode} nombre={it.nivelNombre} /></td>
                  <td className="px-3 py-2"><CambiosResumen it={it} /></td>
                  <td className="px-3 py-2"><Link href={`/diagnosticos/${it.id}`} className="text-primary-700 underline dark:text-primary-300">Ver</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Móvil: tarjetas */}
        <div className="flex flex-col gap-3 md:hidden">
          {historial.items.map((it) => (
            <article key={it.id} className="flex flex-col gap-2 rounded-lg border border-app-border p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium">{it.fecha ? it.fecha.toLocaleDateString("es") : "—"}</span>
                <NivelBadge code={it.nivelCode} nombre={it.nivelNombre} />
              </div>
              <p className="text-xs text-muted">Autor: {it.autorNombre ?? "—"}</p>
              <p><span className="text-muted">Adopción:</span> <span className="font-medium">{it.porcentaje !== null ? `${it.porcentaje.toFixed(2)}%` : "—"}</span></p>
              <CambiosResumen it={it} />
              <Link href={`/diagnosticos/${it.id}`} className="text-primary-700 underline dark:text-primary-300">Ver detalle</Link>
            </article>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

function CambiosResumen({ it }: { it: HistorialDiagnostico["items"][number] }) {
  if (it.esPrimero) return <span className="text-xs text-muted">Primer diagnóstico</span>;
  return (
    <span className="flex flex-wrap items-center gap-2 text-xs">
      <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400"><ArrowUpRight className="size-3.5" aria-hidden /> {it.mejoras} mejora(s)</span>
      <span className="inline-flex items-center gap-0.5 text-red-700 dark:text-red-400"><ArrowDownRight className="size-3.5" aria-hidden /> {it.retrocesos} retroceso(s)</span>
      <span className="inline-flex items-center gap-0.5 text-muted"><Minus className="size-3.5" aria-hidden /> {it.sinCambios} sin cambios</span>
    </span>
  );
}
