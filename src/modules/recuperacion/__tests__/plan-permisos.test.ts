import { beforeEach, describe, expect, it, vi } from "vitest";

// El gate de permiso es lo único bajo prueba: requirePermission lanza, así que el
// wrapper se rechaza ANTES de tocar la BD. Mockeamos prisma para poder importar.
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/permissions", () => ({
  requirePermission: vi.fn(async () => {
    throw new Error("GATE");
  }),
  requireUser: vi.fn(),
  requireRole: vi.fn(),
}));

import { requirePermission } from "@/lib/permissions";
import * as service from "@/modules/recuperacion/services/plan-service";
import { registrarReporte } from "@/modules/recuperacion/services/reporte-induccion-service";
import type { TareaInput, TareaOperativaInput } from "@/modules/recuperacion/schemas/plan-schema";

const tareaEstructura: TareaInput = { titulo: "T", peso: 1, descripcion: undefined, estadoTareaId: undefined, responsableUserId: undefined, acuerdos: undefined, proximaAccion: undefined, proximaFecha: undefined, observaciones: undefined };
const tareaOperativa: TareaOperativaInput = {};

describe("Permisos de recuperación: estructura vs operativo", () => {
  beforeEach(() => vi.clearAllMocks());

  it("crear tarea (manual) exige recuperacion.estructura", async () => {
    await expect(service.crearTarea("pi", tareaEstructura)).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("recuperacion.estructura");
  });
  it("actualizar tarea (estructura) exige recuperacion.estructura", async () => {
    await expect(service.actualizarTarea("t", tareaEstructura)).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("recuperacion.estructura");
  });
  it("quitar tarea exige recuperacion.estructura", async () => {
    await expect(service.quitarTarea("t")).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("recuperacion.estructura");
  });
  it("quitar inducción del plan exige recuperacion.estructura", async () => {
    await expect(service.quitarInduccion("pi")).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("recuperacion.estructura");
  });
  it("la reparación de planes exige configuracion.gestionar", async () => {
    await expect(service.repararPlanesIncompletos()).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("configuracion.gestionar");
  });

  it("actualizar avance operativo exige solo recuperacion.editar", async () => {
    await expect(service.actualizarTareaOperativa("t", tareaOperativa)).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("recuperacion.editar");
  });
  it("cambiar avance exige recuperacion.editar", async () => {
    await expect(service.cambiarAvance("t", 50)).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("recuperacion.editar");
  });
  it("incorporar una inducción oficial exige recuperacion.editar (plantilla activa)", async () => {
    await expect(service.agregarInduccion("plan", "ind")).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("recuperacion.editar");
  });
  it("registrar el reporte de una inducción exige recuperacion.editar (asesor)", async () => {
    await expect(registrarReporte({ planInduccionId: "x", proximaAccion: "a", proximaFecha: "2026-01-01" })).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("recuperacion.editar");
  });
});
