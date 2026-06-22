import { beforeEach, describe, expect, it, vi } from "vitest";

// El gate de permiso se evalúa ANTES de parsear el archivo: requirePermission lanza.
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/permissions", () => ({
  requirePermission: vi.fn(async () => {
    throw new Error("GATE");
  }),
  requireUser: vi.fn(),
  requireRole: vi.fn(),
}));

import { requirePermission } from "@/lib/permissions";
import { previsualizarImportacion, importarColegios } from "@/modules/importacion/services/importacion-service";

const archivo = { buffer: Buffer.from("codigo,nombre\nC,Colegio"), filename: "x.csv" };

describe("Importación: autorización en servidor", () => {
  beforeEach(() => vi.clearAllMocks());

  it("previsualizar exige colegios.importar", async () => {
    await expect(previsualizarImportacion(archivo, "rechazar")).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("colegios.importar");
  });

  it("importar exige colegios.importar", async () => {
    await expect(importarColegios(archivo, { estrategia: "rechazar", modo: "parcial" })).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("colegios.importar");
  });
});
