"use client";

import { useActionState, useMemo, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { fieldControlClass } from "@/components/ui/FormField";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { actualizarPermisosRolAction } from "@/modules/rbac/actions/role-actions";
import type { PermisoConModulo, RolesAdminData } from "@/modules/rbac/services/role-service";
import type { ActionResult } from "@/types";

export function RolesAdmin({ roles, permisos }: RolesAdminData) {
  const [roleId, setRoleId] = useState(roles[0]?.id ?? "");
  const role = roles.find((r) => r.id === roleId) ?? null;
  const [checked, setChecked] = useState<Set<string>>(new Set(role?.permisos ?? []));
  const [busqueda, setBusqueda] = useState("");
  const [state, action] = useActionState<ActionResult | undefined, FormData>(actualizarPermisosRolAction, undefined);

  function cambiarRol(id: string) {
    setRoleId(id);
    const r = roles.find((x) => x.id === id);
    setChecked(new Set(r?.permisos ?? []));
  }
  function toggle(code: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  // Agrupa por módulo y aplica el filtro de búsqueda.
  const grupos = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const map = new Map<string, PermisoConModulo[]>();
    for (const p of permisos) {
      if (q && !p.code.toLowerCase().includes(q) && !(p.description ?? "").toLowerCase().includes(q)) continue;
      const arr = map.get(p.modulo) ?? [];
      arr.push(p);
      map.set(p.modulo, arr);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [permisos, busqueda]);

  const ok = state?.ok === true;
  const error = state && !state.ok ? state.error.message : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="rol" className="text-sm font-medium">Rol</label>
          <select id="rol" value={roleId} onChange={(e) => cambiarRol(e.target.value)} className={fieldControlClass}>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>{r.name}{r.isSystem ? " (sistema)" : ""}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="buscar" className="text-sm font-medium">Buscar permiso</label>
          <input id="buscar" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="p. ej. colegios" className={fieldControlClass} />
        </div>
        <p className="text-sm text-zinc-500">{checked.size} permiso(s) seleccionado(s)</p>
      </div>

      {role?.isSystem ? (
        <Alert variant="info">
          Este es un rol de sistema. Puedes ajustar sus permisos, pero el sistema impedirá dejarlo sin un super administrador activo.
        </Alert>
      ) : null}

      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="roleId" value={roleId} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {grupos.map(([modulo, lista]) => (
            <fieldset key={modulo} className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <legend className="px-1 text-sm font-semibold capitalize">{modulo}</legend>
              <div className="flex flex-col gap-1.5">
                {lista.map((p) => (
                  <label key={p.code} className="flex items-start gap-2 text-sm">
                    <input type="checkbox" name="permisos" value={p.code} checked={checked.has(p.code)} onChange={() => toggle(p.code)} className="mt-0.5" />
                    <span>
                      <span className="font-mono text-xs text-zinc-600 dark:text-zinc-400">{p.code}</span>
                      {p.description ? <span className="block text-xs text-zinc-500">{p.description}</span> : null}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <SubmitButton pendingText="Guardando…">Guardar permisos del rol</SubmitButton>
          {ok ? <Alert variant="success">Permisos actualizados.</Alert> : null}
          {error ? <Alert variant="error">{error}</Alert> : null}
        </div>
      </form>
    </div>
  );
}
