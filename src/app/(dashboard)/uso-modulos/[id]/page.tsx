import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BarChart3, CircleDot } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { NotFoundError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getHistorialRegistro } from "@/modules/uso-modulos/services/uso-modulo-service";

export const metadata: Metadata = { title: "Historial de uso | DATACOLE" };

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="text-sm"><dt className="text-xs uppercase tracking-wide text-muted">{label}</dt><dd className="mt-0.5 text-foreground">{children ?? "—"}</dd></div>;
}
function fmt(v: unknown): string {
  if (v === null || v === undefined) return "—";
  return typeof v === "object" ? JSON.stringify(v) : String(v);
}

export default async function UsoHistorialPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "uso_modulos.ver")) return <AccessDenied />;
  const { id } = await params;
  let data;
  try {
    data = await getHistorialRegistro(id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const r = data.row;
  const campos = ["cantidadUso", "porcentajeUso", "usuariosActivos", "totalUsuarios", "observacion", "fuente"];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={BarChart3} title={`${data.colegioNombre} · ${r.moduloNombre}`} description={`Periodo ${r.anio}-${String(r.mes).padStart(2, "0")}`}
        actions={<Link href="/uso-modulos" className="text-sm text-muted underline">Volver</Link>} />

      <SectionCard title="Valores actuales">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Campo label="Cantidad de uso">{r.cantidadUso}</Campo>
          <Campo label="Porcentaje">{r.porcentajeUso !== null ? `${r.porcentajeUso}%` : "—"}</Campo>
          <Campo label="Usuarios activos">{r.usuariosActivos}</Campo>
          <Campo label="Total usuarios">{r.totalUsuarios}</Campo>
          <Campo label="Fuente">{r.fuente}</Campo>
          <Campo label="Creado por">{data.creadorNombre}</Campo>
          <Campo label="Actualizado por">{data.actualizadorNombre}</Campo>
          <Campo label="Última actualización">{r.updatedAt.toLocaleString("es")}</Campo>
        </dl>
        {r.observacion ? <p className="mt-2 text-sm text-muted">{r.observacion}</p> : null}
      </SectionCard>

      <SectionCard title="Historial de cambios">
        {data.cambios.length === 0 ? (
          <EmptyState title="Sin historial" description="Aún no hay cambios registrados." />
        ) : (
          <ol className="flex flex-col gap-0">
            {data.cambios.slice().reverse().map((c, i, arr) => (
              <li key={c.id} className="relative flex gap-3 pb-4 last:pb-0">
                {i < arr.length - 1 ? <span className="absolute left-3 top-7 h-[calc(100%-0.75rem)] w-px bg-app-border" aria-hidden /> : null}
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-500/15 text-primary-600"><CircleDot className="size-3.5" aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <p className="text-sm font-medium text-foreground">{c.tipo}{c.usuarioNombre ? ` · ${c.usuarioNombre}` : ""}</p>
                    <time className="text-xs text-muted">{c.fecha.toLocaleString("es")}</time>
                  </div>
                  {c.antes || c.despues ? (
                    <div className="mt-1 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
                      {campos.filter((k) => c.despues && k in (c.despues as object)).map((k) => (
                        <span key={k} className="text-muted">{k}: <span className="line-through">{fmt((c.antes as Record<string, unknown> | null)?.[k])}</span> → <b className="text-foreground">{fmt((c.despues as Record<string, unknown>)[k])}</b></span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        )}
      </SectionCard>
    </div>
  );
}
