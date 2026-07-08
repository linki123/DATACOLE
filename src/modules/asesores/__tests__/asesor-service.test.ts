import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotFoundError, ValidationError } from "@/lib/errors";
import * as asesorRepo from "@/modules/asesores/repositories/asesor-repository";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import { actualizarMaxColegiosCore } from "@/modules/asesores/services/asesor-service";
import { MAX_COLEGIOS_LIMITE } from "@/modules/asesores/schemas/asesor-schema";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn() }));
vi.mock("@/modules/asesores/repositories/asesor-repository", () => ({
  findAsesorById: vi.fn(),
  updateMaxColegios: vi.fn(),
}));
vi.mock("@/modules/auditoria/services/audit-service", () => ({ recordAudit: vi.fn() }));

type CoreClient = Parameters<typeof actualizarMaxColegiosCore>[0];

function fakeClient(): CoreClient {
  return { $transaction: async (fn: (t: object) => unknown) => fn({}) } as unknown as CoreClient;
}

const asesor = { id: "p1", maxColegios: 50, userId: "u1", name: "Asesor", username: "asesor", isActive: true };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(asesorRepo.findAsesorById).mockResolvedValue({ ...asesor } as never);
});

describe("actualizarMaxColegiosCore", () => {
  it("actualiza y audita UPDATE cuando el valor cambia", async () => {
    await actualizarMaxColegiosCore(fakeClient(), { asesorProfileId: "p1", maxColegios: 60, actorUserId: "actor" });
    expect(asesorRepo.updateMaxColegios).toHaveBeenCalledWith(expect.anything(), "p1", 60);
    expect(vi.mocked(recordAudit).mock.calls[0][1].action).toBe("UPDATE");
    expect(vi.mocked(recordAudit).mock.calls[0][1].before).toEqual({ maxColegios: 50 });
    expect(vi.mocked(recordAudit).mock.calls[0][1].after).toEqual({ maxColegios: 60 });
  });

  it("es no-op seguro si el valor no cambia (no actualiza ni audita)", async () => {
    await actualizarMaxColegiosCore(fakeClient(), { asesorProfileId: "p1", maxColegios: 50, actorUserId: "actor" });
    expect(asesorRepo.updateMaxColegios).not.toHaveBeenCalled();
    expect(recordAudit).not.toHaveBeenCalled();
  });

  it("lanza NotFound si el asesor no existe o no es válido", async () => {
    vi.mocked(asesorRepo.findAsesorById).mockResolvedValue(null);
    await expect(
      actualizarMaxColegiosCore(fakeClient(), { asesorProfileId: "x", maxColegios: 60, actorUserId: "actor" }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rechaza valores fuera de rango (0, negativo, no entero, sobre el tope)", async () => {
    for (const v of [0, -1, 3.5, MAX_COLEGIOS_LIMITE + 1]) {
      await expect(
        actualizarMaxColegiosCore(fakeClient(), { asesorProfileId: "p1", maxColegios: v, actorUserId: "actor" }),
      ).rejects.toBeInstanceOf(ValidationError);
    }
    expect(asesorRepo.updateMaxColegios).not.toHaveBeenCalled();
  });
});
