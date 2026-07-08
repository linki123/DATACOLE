import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { generarPlantillaUso } from "@/modules/uso-modulos/plantilla";

export async function GET() {
  await requirePermission("uso_modulos.importar");
  const modulos = await prisma.moduloDiagnostico.findMany({ where: { deletedAt: null, activo: true }, select: { code: true, nombre: true }, orderBy: { orden: "asc" } });
  const buffer = await generarPlantillaUso(modulos);
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="plantilla-uso-modulos.xlsx"',
    },
  });
}
