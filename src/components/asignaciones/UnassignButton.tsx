import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { unassignColegioAction } from "@/modules/asignaciones/actions/unassign-colegio";

export function UnassignButton({
  asignacionId,
  asesorProfileId,
}: {
  asignacionId: string;
  asesorProfileId: string;
}) {
  return (
    <ConfirmSubmit
      action={unassignColegioAction}
      label="Desasignar"
      hidden={{ asignacionId, asesorProfileId }}
      variant="danger"
      confirm={{ question: "¿Desasignar este colegio?", confirmLabel: "Sí, desasignar" }}
    />
  );
}
