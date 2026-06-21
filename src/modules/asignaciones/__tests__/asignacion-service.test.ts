import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictError, NotFoundError } from "@/lib/errors";
import * as asesorRepo from "@/modules/asesores/repositories/asesor-repository";
import * as asignacionRepo from "@/modules/asignaciones/repositories/asignacion-repository";
import * as colegioRepo from "@/modules/colegios/repositories/colegio-repository";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import {
  assignColegioCore,
  unassignColegioCore,
} from "@/modules/asignaciones/services/asignacion-service";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/generated/prisma/client", () => ({
  Prisma: { PrismaClientKnownRequestError: class extends Error {} },
}));
vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn() }));
vi.mock("@/modules/asesores/repositories/asesor-repository", () => ({
  countActiveAssignments: vi.fn(),
  findProfileConRol: vi.fn(),
}));
vi.mock("@/modules/asignaciones/repositories/asignacion-repository", () => ({
  findActivaPorColegio: vi.fn(),
  createAsignacion: vi.fn(),
  findById: vi.fn(),
  deactivate: vi.fn(),
}));
vi.mock("@/modules/colegios/repositories/colegio-repository", () => ({
  findAssignableColegioById: vi.fn(),
}));
vi.mock("@/modules/auditoria/services/audit-service", () => ({ recordAudit: vi.fn() }));

type CoreClient = Parameters<typeof assignColegioCore>[0];

function fakeClient(lockRows: Array<{ id: string }> = [{ id: "p1" }]): CoreClient {
  const tx = { $queryRaw: vi.fn().mockResolvedValue(lockRows) };
  return { $transaction: async (fn: (t: typeof tx) => unknown) => fn(tx) } as unknown as CoreClient;
}

function validProfile(overrides: Record<string, unknown> = {}) {
  return {
    id: "p1",
    deletedAt: null,
    maxColegios: 50,
    user: { isActive: true, deletedAt: null, role: { code: "ASESOR" } },
    ...overrides,
  };
}

const input = { asesorProfileId: "p1", colegioId: "c1", actorUserId: "actor" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(colegioRepo.findAssignableColegioById).mockResolvedValue({ id: "c1" });
  vi.mocked(asesorRepo.findProfileConRol).mockResolvedValue(validProfile() as never);
  vi.mocked(asesorRepo.countActiveAssignments).mockResolvedValue(0);
  vi.mocked(asignacionRepo.findActivaPorColegio).mockResolvedValue(null);
  vi.mocked(asignacionRepo.createAsignacion).mockResolvedValue({ id: "a1" });
});

describe("assignColegioCore", () => {
  it("asigna y audita cuando todo es válido", async () => {
    await assignColegioCore(fakeClient(), input);
    expect(asignacionRepo.createAsignacion).toHaveBeenCalled();
    expect(vi.mocked(recordAudit).mock.calls[0][1].action).toBe("INSERT");
  });

  it("bloquea si el colegio está inactivo/eliminado", async () => {
    vi.mocked(colegioRepo.findAssignableColegioById).mockResolvedValue(null);
    await expect(assignColegioCore(fakeClient(), input)).rejects.toBeInstanceOf(ConflictError);
  });

  it("bloquea si el perfil está eliminado (lock vacío)", async () => {
    await expect(assignColegioCore(fakeClient([]), input)).rejects.toBeInstanceOf(ConflictError);
  });

  it("bloquea si el usuario no tiene rol ASESOR", async () => {
    vi.mocked(asesorRepo.findProfileConRol).mockResolvedValue(
      validProfile({ user: { isActive: true, deletedAt: null, role: { code: "COMERCIAL" } } }) as never,
    );
    await expect(assignColegioCore(fakeClient(), input)).rejects.toBeInstanceOf(ConflictError);
  });

  it("bloquea si el usuario está inactivo", async () => {
    vi.mocked(asesorRepo.findProfileConRol).mockResolvedValue(
      validProfile({ user: { isActive: false, deletedAt: null, role: { code: "ASESOR" } } }) as never,
    );
    await expect(assignColegioCore(fakeClient(), input)).rejects.toBeInstanceOf(ConflictError);
  });

  it("bloquea al alcanzar maxColegios", async () => {
    vi.mocked(asesorRepo.findProfileConRol).mockResolvedValue(validProfile({ maxColegios: 2 }) as never);
    vi.mocked(asesorRepo.countActiveAssignments).mockResolvedValue(2);
    await expect(assignColegioCore(fakeClient(), input)).rejects.toBeInstanceOf(ConflictError);
  });

  it("bloquea si el colegio ya tiene asignación activa", async () => {
    vi.mocked(asignacionRepo.findActivaPorColegio).mockResolvedValue({ id: "otra" });
    await expect(assignColegioCore(fakeClient(), input)).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("unassignColegioCore", () => {
  function fakeClientNoTx(): CoreClient {
    return { $transaction: async (fn: (t: object) => unknown) => fn({}) } as unknown as CoreClient;
  }

  it("desasigna y audita UPDATE cuando está activa", async () => {
    vi.mocked(asignacionRepo.findById).mockResolvedValue({
      id: "a1",
      activo: true,
      deletedAt: null,
      colegioId: "c1",
      asesorProfileId: "p1",
    });
    await unassignColegioCore(fakeClientNoTx(), { asignacionId: "a1", actorUserId: "actor" });
    expect(asignacionRepo.deactivate).toHaveBeenCalledWith(expect.anything(), "a1");
    expect(vi.mocked(recordAudit).mock.calls[0][1].action).toBe("UPDATE");
  });

  it("es no-op seguro si ya estaba inactiva", async () => {
    vi.mocked(asignacionRepo.findById).mockResolvedValue({
      id: "a1",
      activo: false,
      deletedAt: null,
      colegioId: "c1",
      asesorProfileId: "p1",
    });
    await unassignColegioCore(fakeClientNoTx(), { asignacionId: "a1", actorUserId: "actor" });
    expect(asignacionRepo.deactivate).not.toHaveBeenCalled();
  });

  it("lanza NotFound si no existe", async () => {
    vi.mocked(asignacionRepo.findById).mockResolvedValue(null);
    await expect(
      unassignColegioCore(fakeClientNoTx(), { asignacionId: "x", actorUserId: "actor" }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
