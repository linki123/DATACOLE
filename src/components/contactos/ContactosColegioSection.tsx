import { ContactosAdmin } from "@/components/contactos/ContactosAdmin";
import { getContactosConTipos } from "@/modules/contactos/services/contacto-service";

export async function ContactosColegioSection({ colegioId, canGestionar }: { colegioId: string; canGestionar: boolean }) {
  const { contactos, tipos } = await getContactosConTipos(colegioId);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Contactos</h2>
      <ContactosAdmin colegioId={colegioId} contactos={contactos} tipos={tipos} canGestionar={canGestionar} />
    </section>
  );
}
