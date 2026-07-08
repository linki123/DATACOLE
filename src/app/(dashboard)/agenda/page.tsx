import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { PageHeader } from "@/components/ui/PageHeader";
import { CalendarioApp } from "@/components/agenda/CalendarioApp";
import { hasPermission } from "@/lib/rbac";
import { getSessionUser } from "@/lib/session";
import { getAsesoresParaCalendario, getCalendario } from "@/modules/agenda/services/calendario-service";
import { getDatosFormularioActividad } from "@/modules/actividades/services/actividad-service";
import { fechaBaseDesde, limaDayKey, rangoVista, VISTAS, type Vista } from "@/modules/agenda/vista";

export const metadata: Metadata = { title: "Calendario | DATACOLE" };

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v ?? "").trim();
}

export default async function AgendaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user, "agenda.ver")) return <AccessDenied />;

  const sp = await searchParams;
  const vistaRaw = one(sp.vista) as Vista;
  const vista: Vista = VISTAS.includes(vistaRaw) ? vistaRaw : "semana";
  const fechaParam = one(sp.fecha);
  const base = fechaBaseDesde(fechaParam || undefined, new Date());
  const fechaBase = limaDayKey(base);
  const rango = rangoVista(vista, base);
  const selectedAsesorIds = one(sp.asesores) ? one(sp.asesores).split(",").filter(Boolean) : [];

  const calendario = await getCalendario(rango, { asesorProfileIds: selectedAsesorIds });

  const [asesores, datosForm] = await Promise.all([
    calendario.puedeVerEquipo ? getAsesoresParaCalendario() : Promise.resolve([]),
    calendario.puedeGestionar ? getDatosFormularioActividad() : Promise.resolve(null),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon={CalendarDays}
        title="Calendario"
        description="Tu jornada en un solo lugar: reuniones y pendientes. Arrastra para reprogramar."
      />
      <CalendarioApp
        vista={vista}
        fechaBase={fechaBase}
        eventos={calendario.eventos}
        meUserId={user.id}
        owners={calendario.owners}
        asesores={asesores}
        selectedAsesorIds={selectedAsesorIds}
        puedeGestionar={calendario.puedeGestionar}
        datosForm={datosForm}
      />
    </div>
  );
}
