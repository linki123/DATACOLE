import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotFoundError, ValidationError } from "@/lib/errors";
import type { CurrentUser } from "@/lib/rbac";
import { requirePermission } from "@/lib/permissions";
import * as colegioRepo from "@/modules/colegios/repositories/colegio-repository";
import { findEstadoById } from "@/modules/configuracion/repositories/estado-repository";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import type { ColegioDetail } from "@/modules/colegios/types";
import {
  createColegio,
  setColegioActive,
  softDeleteColegio,
  updateColegio,
} from "@/modules/colegios/services/colegio-service";

vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: async (fn: (tx: unknown) => unknown) => fn({}) },
}));
vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn() }));
vi.mock("@/modules/colegios/repositories/colegio-repository", () => ({
  findColegioDetail: vi.fn(),
  listColegios: vi.fn(),
  createColegio: vi.fn(),
  updateColegio: vi.fn(),
  setActive: vi.fn(),
  softDeleteColegio: vi.fn(),
}));
vi.mock("@/modules/configuracion/repositories/estado-repository", () => ({ findEstadoById: vi.fn() }));
vi.mock("@/modules/auditoria/services/audit-service", () => ({ recordAudit: vi.fn() }));
// El alta del colegio dispara la creación del plan; se aísla del servicio de recuperación.
vi.mock("@/modules/recuperacion/services/plan-service", () => ({ generarPlanEnTx: vi.fn() }));

const actor: CurrentUser = {
  id: "actor1",
  username: "admin",
  name: "Admin",
  isActive: true,
  role: { id: "r", code: "JEFE_SOPORTE", name: "Jefe", permissions: ["configuracion.gestionar"] },
};

function detail(overrides: Partial<ColegioDetail> = {}): ColegioDetail {
  return {
    id: "c1",
    codigo: null,
    nombre: "Colegio A",
    urlInstancia: null,
    estadoId: null,
    estado: null,
    contactoPrincipal: null,
    telefono: null,
    email: null,
    ciudad: "Lima",
    distrito: null,
    observaciones: null,
    activo: true,
    deletedAt: null,
    asesorActual: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requirePermission).mockResolvedValue(actor);
});

describe("createColegio", () => {
  it("crea y audita INSERT cuando el estado es válido", async () => {
    vi.mocked(findEstadoById).mockResolvedValue({ id: "e1" });
    vi.mocked(colegioRepo.createColegio).mockResolvedValue({ id: "c9" });
    await createColegio({ nombre: "Nuevo", estadoId: "e1" });
    expect(colegioRepo.createColegio).toHaveBeenCalled();
    expect(vi.mocked(recordAudit).mock.calls[0][1].action).toBe("INSERT");
  });

  it("rechaza estadoId inexistente", async () => {
    vi.mocked(findEstadoById).mockResolvedValue(null);
    await expect(createColegio({ nombre: "Nuevo", estadoId: "noexiste" })).rejects.toBeInstanceOf(ValidationError);
    expect(colegioRepo.createColegio).not.toHaveBeenCalled();
  });
});

describe("updateColegio", () => {
  it("lanza NotFound si el colegio no existe", async () => {
    vi.mocked(colegioRepo.findColegioDetail).mockResolvedValue(null);
    await expect(updateColegio("x", { nombre: "X" })).rejects.toBeInstanceOf(NotFoundError);
  });

  it("audita UPDATE con before/after", async () => {
    vi.mocked(colegioRepo.findColegioDetail).mockResolvedValue(detail());
    await updateColegio("c1", { nombre: "Colegio B", ciudad: "Cusco" });
    expect(colegioRepo.updateColegio).toHaveBeenCalled();
    const audit = vi.mocked(recordAudit).mock.calls[0][1];
    expect(audit.action).toBe("UPDATE");
    expect(audit.before).toMatchObject({ nombre: "Colegio A" });
    expect(audit.after).toMatchObject({ nombre: "Colegio B" });
  });
});

describe("setColegioActive", () => {
  it("no hace nada si el estado de actividad no cambia", async () => {
    vi.mocked(colegioRepo.findColegioDetail).mockResolvedValue(detail({ activo: true }));
    await setColegioActive("c1", true);
    expect(colegioRepo.setActive).not.toHaveBeenCalled();
  });

  it("desactiva y audita", async () => {
    vi.mocked(colegioRepo.findColegioDetail).mockResolvedValue(detail({ activo: true }));
    await setColegioActive("c1", false);
    expect(colegioRepo.setActive).toHaveBeenCalledWith(expect.anything(), "c1", false);
  });
});

describe("softDeleteColegio", () => {
  it("elimina lógicamente y audita SOFT_DELETE", async () => {
    vi.mocked(colegioRepo.findColegioDetail).mockResolvedValue(detail());
    await softDeleteColegio("c1");
    expect(colegioRepo.softDeleteColegio).toHaveBeenCalledWith(expect.anything(), "c1");
    expect(vi.mocked(recordAudit).mock.calls[0][1].action).toBe("SOFT_DELETE");
  });
});
