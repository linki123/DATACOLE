import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FileSpreadsheet } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { NotFoundError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getImportacionDetalle } from "@/modules/uso-modulos/services/uso-modulo-service";

export const metadata: Metadata = { title: "Detalle de importación | DATACOLE" };

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="text-sm"><dt className="text-xs uppercase tracking-wide text-muted">{label}</dt><dd className="mt-0.5 text-foreground">{children}</dd></div>;
}

export default async function ImportacionDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "uso_modulos.importar")) return <AccessDenied />;
  const { id } = await params;
  let data;
  try {
    data = await getImportacionDetalle(id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const l = data.lote;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={FileSpreadsheet} title={l.archivoNombre} description={`Importación ${l.estado.replace(/_/g, " ").toLowerCase()}`}
        actions={<Link href="/uso-modulos/importaciones" className="text-sm text-muted underline">Volver</Link>} />

      <SectionCard title="Resumen">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          <Campo label="Tipo">{l.tipoArchivo}</Campo>
          <Campo label="Periodo">{l.anio}-{String(l.mes).padStart(2, "0")}</Campo>
          <Campo label="Modo">{l.modo.replace(/_/g, " ").toLowerCase()}</Campo>
          <Campo label="Usuario">{data.creadoPorNombre ?? "—"}</Campo>
          <Campo label="Fecha">{l.createdAt.toLocaleString("es")}</Campo>
          <Campo label="Estado">{l.estado.replace(/_/g, " ").toLowerCase()}</Campo>
          <Campo label="Filas totales">{l.filasTotales}</Campo>
          <Campo label="Válidas">{l.filasValidas}</Campo>
          <Campo label="Inválidas">{l.filasInvalidas}</Campo>
          <Campo label="Creados">{l.creados}</Campo>
          <Campo label="Actualizados">{l.actualizados}</Campo>
          <Campo label="Omitidos">{l.omitidos}</Campo>
        </dl>
      </SectionCard>

      <SectionCard title={`Errores por fila (${data.errores.length})`} actions={data.errores.length > 0 ? <a href={`/uso-modulos/importaciones/${l.id}/errores`} className="text-sm text-primary-700 underline dark:text-primary-300">Descargar CSV</a> : null}>
        {data.errores.length === 0 ? (
          <EmptyState title="Sin errores" description="Todas las filas válidas se procesaron correctamente." />
        ) : (
          <div className="max-h-96 overflow-auto rounded border border-app-border">
            <table className="w-full text-xs">
              <thead className="bg-surface-muted/60"><tr><th className="p-2 text-left">Fila</th><th className="p-2 text-left">Columna</th><th className="p-2 text-left">Valor</th><th className="p-2 text-left">Código</th><th className="p-2 text-left">Mensaje</th></tr></thead>
              <tbody>{data.errores.map((e) => <tr key={e.id} className="border-t border-app-border"><td className="p-2">{e.fila}</td><td className="p-2">{e.columna ?? "—"}</td><td className="p-2">{e.valor ?? "—"}</td><td className="p-2">{e.codigo}</td><td className="p-2">{e.mensaje}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
