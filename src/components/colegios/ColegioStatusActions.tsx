import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { setColegioActiveAction } from "@/modules/colegios/actions/set-colegio-active";
import { softDeleteColegioAction } from "@/modules/colegios/actions/soft-delete-colegio";

type Props = { id: string; activo: boolean };

export function ColegioStatusActions({ id, activo }: Props) {
  return (
    <div className="flex flex-wrap items-start gap-4">
      {activo ? (
        <ConfirmSubmit
          action={setColegioActiveAction}
          label="Desactivar"
          hidden={{ id, activo: "false" }}
          variant="danger"
          confirm={{ question: "¿Desactivar este colegio?", confirmLabel: "Sí, desactivar" }}
        />
      ) : (
        <ConfirmSubmit action={setColegioActiveAction} label="Activar" hidden={{ id, activo: "true" }} />
      )}
      <ConfirmSubmit
        action={softDeleteColegioAction}
        label="Eliminar (lógico)"
        hidden={{ id }}
        variant="danger"
        confirm={{ question: "¿Eliminar lógicamente este colegio?", confirmLabel: "Sí, eliminar" }}
      />
    </div>
  );
}
