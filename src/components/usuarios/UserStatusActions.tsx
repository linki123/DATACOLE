import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { setUserActiveAction } from "@/modules/usuarios/actions/set-user-active";
import { softDeleteUserAction } from "@/modules/usuarios/actions/soft-delete-user";

type Props = { id: string; isActive: boolean; isSelf: boolean };

export function UserStatusActions({ id, isActive, isSelf }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start gap-4">
        {isActive ? (
          <ConfirmSubmit
            action={setUserActiveAction}
            label="Desactivar"
            hidden={{ id, active: "false" }}
            variant="danger"
            disabled={isSelf}
            confirm={{ question: "¿Desactivar este usuario?", confirmLabel: "Sí, desactivar" }}
          />
        ) : (
          <ConfirmSubmit action={setUserActiveAction} label="Activar" hidden={{ id, active: "true" }} />
        )}
        <ConfirmSubmit
          action={softDeleteUserAction}
          label="Eliminar (lógico)"
          hidden={{ id }}
          variant="danger"
          disabled={isSelf}
          confirm={{ question: "¿Eliminar lógicamente este usuario?", confirmLabel: "Sí, eliminar" }}
        />
      </div>
      {isSelf ? (
        <p className="text-xs text-zinc-500">No puedes desactivarte ni eliminarte a ti mismo.</p>
      ) : null}
    </div>
  );
}
