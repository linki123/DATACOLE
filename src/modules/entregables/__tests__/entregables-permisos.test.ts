import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/permissions", () => ({
  requirePermission: vi.fn(async () => {
    throw new Error("GATE");
  }),
  requireUser: vi.fn(),
  requireRole: vi.fn(),
}));

import { requirePermission } from "@/lib/permissions";
import { listEntregables, crearEntregable } from "@/modules/entregables/services/entregable-service";

describe("Entregables: autorización en servidor", () => {
  beforeEach(() => vi.clearAllMocks());

  it("listar exige entregables.ver", async () => {
    await expect(listEntregables()).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("entregables.ver");
  });
  it("crear exige entregables.gestionar", async () => {
    await expect(crearEntregable({ tipo: "VIDEO", titulo: "x", estado: "PUBLICADO" } as never)).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("entregables.gestionar");
  });
});
