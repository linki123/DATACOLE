import ExcelJS from "exceljs";

/** Genera la plantilla oficial de importación de uso de módulos (hoja de datos + instrucciones). */
export async function generarPlantillaUso(modulos: { code: string; nombre: string }[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "DATACOLE";

  const datos = wb.addWorksheet("Datos");
  datos.columns = [
    { header: "codigo_colegio", key: "codigo_colegio", width: 18 },
    { header: "codigo_modulo", key: "codigo_modulo", width: 16 },
    { header: "periodo", key: "periodo", width: 12 },
    { header: "cantidad_uso", key: "cantidad_uso", width: 14 },
    { header: "porcentaje_uso", key: "porcentaje_uso", width: 16 },
    { header: "usuarios_activos", key: "usuarios_activos", width: 16 },
    { header: "total_usuarios", key: "total_usuarios", width: 14 },
    { header: "observacion", key: "observacion", width: 30 },
  ];
  datos.getRow(1).font = { bold: true };
  datos.addRow({ codigo_colegio: "C001", codigo_modulo: modulos[0]?.code ?? "WEB", periodo: "2026-05", cantidad_uso: 120, porcentaje_uso: 45, usuarios_activos: 18, total_usuarios: 40, observacion: "Ejemplo" });

  const instr = wb.addWorksheet("Instrucciones");
  instr.columns = [{ width: 90 }];
  const lineas = [
    "Plantilla de importación de USO DE MÓDULOS — DATACOLE",
    "",
    "Identidad lógica: colegio + módulo + periodo. Reimportar el mismo archivo ACTUALIZA (no duplica).",
    "",
    "Columnas:",
    "• codigo_colegio: OBLIGATORIO. Código único estable del colegio (no el nombre).",
    "• codigo_modulo: OBLIGATORIO. Código oficial del módulo (ver hoja 'Módulos').",
    "• periodo: OBLIGATORIO. Formato YYYY-MM (ej. 2026-05).",
    "• cantidad_uso: OBLIGATORIO. Entero ≥ 0.",
    "• porcentaje_uso: opcional. Entre 0 y 100.",
    "• usuarios_activos: opcional. Entero ≥ 0. No puede superar total_usuarios.",
    "• total_usuarios: opcional. Entero ≥ 0.",
    "• observacion: opcional (máx. 500).",
    "",
    "No se ejecutan fórmulas ni macros. Se valida cada fila antes de importar (vista previa).",
  ];
  lineas.forEach((l) => instr.addRow([l]));

  const cat = wb.addWorksheet("Módulos");
  cat.columns = [{ header: "code", key: "code", width: 16 }, { header: "nombre", key: "nombre", width: 30 }];
  cat.getRow(1).font = { bold: true };
  modulos.forEach((m) => cat.addRow({ code: m.code, nombre: m.nombre }));

  return Buffer.from(await wb.xlsx.writeBuffer());
}
