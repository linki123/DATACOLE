import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildNavGroups } from "@/components/layout/nav-items";
import type { CurrentUser } from "@/lib/rbac";

// Usuario con TODOS los permisos que condicionan la navegación (jefatura), para que
// `buildNavGroups` emita todos los enlaces y poder verificar que cada uno existe.
const PERMISOS_NAV = [
  "dashboard.ejecutivo.ver",
  "agenda.ver",
  "notificaciones.ver",
  "colegios.ver",
  "diagnosticos.ver",
  "recuperacion.ver",
  "metas.ver",
  "uso_modulos.ver",
  "reportes.exportar",
  "entregables.ver",
  "asesores.ver",
  "usuarios.ver",
  "permisos.gestionar",
  "configuracion.gestionar",
];

function userConPermisos(permissions: string[]): CurrentUser {
  return {
    id: "u1",
    username: "jefe",
    name: "Jefe",
    isActive: true,
    role: { id: "r1", code: "JEFE_SISTEMAS", name: "Jefe de Sistemas", permissions },
  };
}

/** Mapea un href estático del sidebar al archivo de página esperado en App Router. */
function pageFileFor(href: string): string {
  return join(process.cwd(), "src", "app", "(dashboard)", href, "page.tsx");
}

const links = buildNavGroups(userConPermisos(PERMISOS_NAV), 0).flatMap((g) => g.items);

describe("navegación del sidebar", () => {
  it("incluye «Historial de diagnósticos» apuntando a la ruta canónica /diagnosticos/historial", () => {
    const historial = links.find((l) => l.label === "Historial de diagnósticos");
    expect(historial).toBeDefined();
    expect(historial?.href).toBe("/diagnosticos/historial");
  });

  it("la página /diagnosticos/historial existe en el App Router (no 404)", () => {
    expect(existsSync(pageFileFor("/diagnosticos/historial"))).toBe(true);
  });

  it("cada enlace del sidebar corresponde a una página existente (sin rutas rotas)", () => {
    const rotos = links.filter((l) => !existsSync(pageFileFor(l.href)));
    expect(rotos.map((l) => l.href)).toEqual([]);
  });

  it("un asesor (sin diagnosticos.ver) no ve el enlace de historial", () => {
    const soloRecuperacion = buildNavGroups(userConPermisos(["recuperacion.ver"]), 0).flatMap((g) => g.items);
    expect(soloRecuperacion.find((l) => l.label === "Historial de diagnósticos")).toBeUndefined();
  });
});
