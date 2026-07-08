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
import { getReporteMetas } from "@/modules/metas/services/meta-report-service";
import { getMetasConfig, crearMeta } from "@/modules/metas/services/meta-config-service";
import { cerrarPeriodo } from "@/modules/metas/services/meta-cierre-service";

describe("Metas: autorización en servidor", () => {
  beforeEach(() => vi.clearAllMocks());

  it("ver el reporte exige metas.ver", async () => {
    await expect(getReporteMetas({ periodicidad: "DIARIA", fecha: new Date() })).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("metas.ver");
  });
  it("ver la configuración exige metas.configurar", async () => {
    await expect(getMetasConfig()).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("metas.configurar");
  });
  it("crear meta exige metas.configurar", async () => {
    await expect(crearMeta({ code: "X", nombre: "X", periodicidad: "DIARIA", tipoMedicion: "CANTIDAD", metricaCode: "REUNIONES_AGENDADAS", alcance: "ROL", orden: 0, activa: true } as never)).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("metas.configurar");
  });
  it("cerrar periodo exige metas.cerrar_periodo", async () => {
    await expect(cerrarPeriodo("DIARIA", new Date())).rejects.toThrow();
    expect(requirePermission).toHaveBeenCalledWith("metas.cerrar_periodo");
  });
});
