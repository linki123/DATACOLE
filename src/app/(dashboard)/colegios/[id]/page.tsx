import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { CollapsibleSection } from "@/components/ui/CollapsibleSection";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { ColegioForm } from "@/components/colegios/ColegioForm";
import { ColegioStatusActions } from "@/components/colegios/ColegioStatusActions";
import { DiagnosticoColegioSection } from "@/components/diagnosticos/DiagnosticoColegioSection";
import { RecuperacionColegioSection } from "@/components/recuperacion/RecuperacionColegioSection";
import { ContactosColegioSection } from "@/components/contactos/ContactosColegioSection";
import { ReunionesColegioSection } from "@/components/reuniones/ReunionesColegioSection";
import { Resumen360Section } from "@/components/dashboard/Resumen360Section";
import { NotFoundError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { listActiveEstados } from "@/modules/configuracion/repositories/estado-repository";
import { getColegioDetail } from "@/modules/colegios/services/colegio-service";
import { updateColegioAction } from "@/modules/colegios/actions/update-colegio";
import type { ColegioDetail } from "@/modules/colegios/types";

export const metadata: Metadata = { title: "Ficha del colegio | DATACOLE" };

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}

export default async function ColegioDetallePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "colegios.ver")) return <AccessDenied />;

  const { id } = await params;
  let colegio: ColegioDetail;
  try {
    colegio = await getColegioDetail(id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  const canEdit = hasPermission(user, "colegios.editar");
  const canDeactivate = hasPermission(user, "colegios.desactivar");

  // Tabs visibles según permisos (cada tab carga SOLO su sección, server-side).
  const tabs = [
    { id: "resumen", label: "Resumen", show: true },
    { id: "diagnostico", label: "Diagnóstico", show: hasPermission(user, "diagnosticos.ver") },
    { id: "recuperacion", label: "Ruta de Inducciones", show: hasPermission(user, "recuperacion.ver") },
    { id: "actividades", label: "Actividades", show: hasPermission(user, "contactos.ver") || hasPermission(user, "reuniones.ver") },
    { id: "uso", label: "Uso de módulos", show: hasPermission(user, "uso_modulos.ver") },
  ].filter((t) => t.show);
  const tabRaw = one((await searchParams).tab);
  const tab = tabs.some((t) => t.id === tabRaw) ? tabRaw : "resumen";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={colegio.nombre}
        description={`${colegio.estado?.nombre ?? "Sin estado"} · ${colegio.activo ? "Activo" : "Inactivo"}${colegio.asesorActual ? ` · Asesor: ${colegio.asesorActual.name}` : " · Sin asesor"}`}
        actions={<Link href="/colegios" className="text-sm text-muted underline">Volver</Link>}
      />

      <nav aria-label="Secciones del colegio" className="flex flex-wrap gap-1 border-b border-app-border">
        {tabs.map((t) => {
          const activo = t.id === tab;
          return (
            <Link key={t.id} href={`/colegios/${id}?tab=${t.id}`} aria-current={activo ? "page" : undefined}
              className={cn("-mb-px rounded-t-md border-b-2 px-3 py-2 text-sm transition-colors", activo ? "border-primary-600 font-medium text-primary-700 dark:text-primary-300" : "border-transparent text-muted hover:text-foreground")}>
              {t.label}
            </Link>
          );
        })}
      </nav>

      {tab === "resumen" ? (
        <div className="flex flex-col gap-4">
          <Resumen360Section colegioId={colegio.id} />
          {colegio.asesorActual ? (
            <p className="text-sm text-muted">Asesor: <span className="text-foreground">{colegio.asesorActual.name}</span> @{colegio.asesorActual.username}
              {hasPermission(user, "asesores.ver") ? <> · <Link href={`/asesores/${colegio.asesorActual.asesorProfileId}`} className="text-primary-700 underline dark:text-primary-300">Asignaciones</Link></> : null}
            </p>
          ) : null}
          {canEdit || canDeactivate ? (
            <CollapsibleSection title="Editar datos del colegio">
              <div className="flex flex-col gap-4">
                {canEdit ? <ColegioForm action={updateColegioAction} estados={await listActiveEstados()} id={colegio.id} defaults={colegio} extraEstado={colegio.estado ? { id: colegio.estado.id, nombre: colegio.estado.nombre } : null} submitLabel="Guardar" /> : null}
                {canDeactivate ? <ColegioStatusActions id={colegio.id} activo={colegio.activo} /> : null}
              </div>
            </CollapsibleSection>
          ) : null}
        </div>
      ) : null}

      {tab === "diagnostico" ? <DiagnosticoColegioSection colegioId={colegio.id} canCrear={hasPermission(user, "diagnosticos.crear")} /> : null}
      {tab === "recuperacion" ? <RecuperacionColegioSection colegioId={colegio.id} /> : null}
      {tab === "actividades" ? (
        <div className="flex flex-col gap-6">
          {hasPermission(user, "contactos.ver") ? <ContactosColegioSection colegioId={colegio.id} canGestionar={hasPermission(user, "contactos.gestionar")} /> : null}
          {hasPermission(user, "reuniones.ver") ? <ReunionesColegioSection colegioId={colegio.id} canGestionar={hasPermission(user, "reuniones.gestionar")} /> : null}
        </div>
      ) : null}
      {tab === "uso" ? (
        <SectionCard title="Uso de módulos" description="Uso real registrado por periodo para este colegio.">
          <Link href={`/uso-modulos?colegioId=${colegio.id}`} className={buttonClasses("secondary")}>Ver uso de módulos del colegio</Link>
        </SectionCard>
      ) : null}
    </div>
  );
}
