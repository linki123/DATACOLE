import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import { computeFilasCore } from "@/modules/metas/services/meta-report-service";
import { cerrarPeriodoCore } from "@/modules/metas/services/meta-cierre-service";
import type { MetaConfig } from "@/modules/metas/types";

const suite = hasTestDb ? describe : describe.skip;
// Miércoles ~10:00 Lima; el periodo diario/semana lo contiene.
const FECHA = new Date("2026-06-24T15:00:00Z");
const AHORA_ABIERTO = new Date("2026-06-24T16:00:00Z"); // dentro del periodo → abierto
const AHORA_CERRADO = new Date("2026-08-01T00:00:00Z"); // muy posterior → periodo cerrado

function meta(over: Partial<MetaConfig>): MetaConfig {
  return {
    id: over.code ?? "m", code: over.code ?? "M", nombre: over.nombre ?? "Meta", descripcion: null,
    periodicidad: over.periodicidad ?? "DIARIA", tipoMedicion: over.tipoMedicion ?? "CANTIDAD", unidad: over.unidad ?? "u",
    valorMinimo: over.valorMinimo ?? null, valorObjetivo: over.valorObjetivo ?? null, valorMaximo: over.valorMaximo ?? null,
    alcance: "ROL", rolCode: "ASESOR", metricaCode: over.metricaCode ?? "REUNIONES_AGENDADAS", orden: 0, activa: true,
  };
}

suite("Metas — integración", () => {
  const prisma = getTestPrisma();

  async function asesor(username: string): Promise<{ userId: string; profileId: string }> {
    const role = await prisma.role.create({ data: { code: `R-${username}`, name: `Asesor ${username}`, isSystem: false } });
    const user = await prisma.user.create({ data: { id: username, username, name: username, passwordHash: "x", roleId: role.id, isActive: true } });
    const profile = await prisma.asesorProfile.create({ data: { userId: user.id, maxColegios: 50 } });
    return { userId: user.id, profileId: profile.id };
  }
  async function colegio(nombre: string): Promise<string> {
    return (await prisma.colegio.create({ data: { nombre, activo: true } })).id;
  }
  async function reunion(
    colegioId: string,
    userId: string,
    estado: "PROGRAMADA" | "REALIZADA" | "CANCELADA",
    opts?: { resultado?: string; createdAt?: Date; fecha?: Date },
  ): Promise<void> {
    // La meta REUNIONES_AGENDADAS cuenta por createdAt (cuándo se agendó), no por la fecha de la reunión.
    await prisma.reunion.create({
      data: { colegioId, responsableUserId: userId, fecha: opts?.fecha ?? FECHA, createdAt: opts?.createdAt ?? FECHA, asunto: "x", estado, resultado: opts?.resultado ?? null },
    });
  }
  async function revision(colegioId: string, userId: string, resultado: "SIN_CAMBIOS" | "CON_CAMBIOS" = "CON_CAMBIOS"): Promise<void> {
    await prisma.revisionColegio.create({
      data: { colegioId, asesorUserId: userId, resultado, cantidadCriteriosRevisados: 1, cantidadCambios: resultado === "CON_CAMBIOS" ? 1 : 0, revisadaAt: FECHA },
    });
  }

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("cuenta 4 reuniones agendadas → CUMPLIDA; las canceladas no cuentan como realizadas", async () => {
    const { userId } = await asesor("a1");
    const c = await colegio("C1");
    for (let i = 0; i < 4; i++) await reunion(c, userId, "PROGRAMADA");
    await reunion(c, userId, "CANCELADA");

    const [agendadas] = await computeFilasCore({ db: prisma, periodicidad: "DIARIA", fecha: FECHA, userId, ahora: AHORA_ABIERTO }, [meta({ code: "REUNIONES_AGENDADAS", tipoMedicion: "CANTIDAD", valorObjetivo: 4, metricaCode: "REUNIONES_AGENDADAS" })]);
    expect(agendadas.resultado).toBe(4); // 4 programadas, cancelada excluida
    expect(agendadas.estado).toBe("CUMPLIDA");

    // Las reuniones NO alimentan la meta de revisiones (fuente: RevisionColegio).
    const [revisadas] = await computeFilasCore({ db: prisma, periodicidad: "DIARIA", fecha: FECHA, userId, ahora: AHORA_ABIERTO }, [meta({ code: "REVISIONES_COLEGIOS_DIARIO", tipoMedicion: "CANTIDAD", valorObjetivo: 15, metricaCode: "REVISIONES_COLEGIOS_DIARIO" })]);
    expect(revisadas.resultado).toBe(0);
  });

  it("revisiones a colegios: un colegio cuenta una sola vez; cuentas asesoradas por reunión", async () => {
    const { userId } = await asesor("a3");
    const c = await colegio("C3");
    // Dos revisiones del MISMO colegio (sin/con cambios) → cuenta 1 (sin doble conteo).
    await revision(c, userId, "SIN_CAMBIOS");
    await revision(c, userId, "CON_CAMBIOS");

    const [revisadas] = await computeFilasCore({ db: prisma, periodicidad: "SEMANAL", fecha: FECHA, userId, ahora: AHORA_ABIERTO }, [meta({ code: "CR", periodicidad: "SEMANAL", tipoMedicion: "CANTIDAD", metricaCode: "REVISIONES_COLEGIOS_DIARIO" })]);
    expect(revisadas.resultado).toBe(1); // sin doble conteo
    // Cuentas asesoradas siguen siendo por reunión REALIZADA con resultado.
    await reunion(c, userId, "REALIZADA", { resultado: "Avance" });
    const [asesoradas] = await computeFilasCore({ db: prisma, periodicidad: "SEMANAL", fecha: FECHA, userId, ahora: AHORA_ABIERTO }, [meta({ code: "CA", periodicidad: "SEMANAL", tipoMedicion: "CANTIDAD", valorObjetivo: 20, metricaCode: "CUENTAS_ASESORADAS" })]);
    expect(asesoradas.resultado).toBe(1);
  });

  it("atribución por autor: la actividad de un asesor no cuenta para otro", async () => {
    const a = await asesor("aut1");
    const b = await asesor("aut2");
    const c = await colegio("C4");
    await reunion(c, a.userId, "PROGRAMADA");
    const [filaB] = await computeFilasCore({ db: prisma, periodicidad: "DIARIA", fecha: FECHA, userId: b.userId, ahora: AHORA_ABIERTO }, [meta({ metricaCode: "REUNIONES_AGENDADAS", tipoMedicion: "CANTIDAD", valorObjetivo: 4 })]);
    expect(filaB.resultado).toBe(0);
  });

  async function agendadasHoy(userId: string): Promise<number> {
    const [f] = await computeFilasCore({ db: prisma, periodicidad: "DIARIA", fecha: FECHA, userId, ahora: AHORA_ABIERTO }, [meta({ metricaCode: "REUNIONES_AGENDADAS", tipoMedicion: "CANTIDAD", valorObjetivo: 4 })]);
    return f.resultado ?? -1;
  }

  it("REUNIONES_AGENDADAS cuenta por createdAt: una reunión futura creada hoy cuenta hoy", async () => {
    const { userId } = await asesor("ag1");
    const c = await colegio("CAG1");
    const futuro = new Date("2026-07-10T15:00:00Z"); // fecha de la reunión: dentro de 16 días
    await reunion(c, userId, "PROGRAMADA", { createdAt: FECHA, fecha: futuro });
    expect(await agendadasHoy(userId)).toBe(1); // cuenta hoy por createdAt, no por la fecha futura
  });

  it("una reunión cancelada el mismo día no infla el conteo de agendadas", async () => {
    const { userId } = await asesor("ag2");
    const c = await colegio("CAG2");
    await reunion(c, userId, "PROGRAMADA", { createdAt: FECHA });
    await reunion(c, userId, "CANCELADA", { createdAt: FECHA });
    expect(await agendadasHoy(userId)).toBe(1); // la cancelada no cuenta
  });

  it("reprogramar (cambia la fecha, no createdAt) no vuelve a sumar", async () => {
    const { userId } = await asesor("ag3");
    const c = await colegio("CAG3");
    const r = await prisma.reunion.create({ data: { colegioId: c, responsableUserId: userId, fecha: FECHA, createdAt: FECHA, asunto: "x", estado: "PROGRAMADA" } });
    expect(await agendadasHoy(userId)).toBe(1);
    // Reprogramar mueve la fecha de la reunión a otro día; createdAt permanece → sigue contando 1 hoy.
    await prisma.reunion.update({ where: { id: r.id }, data: { fecha: new Date("2026-07-01T15:00:00Z"), estado: "REPROGRAMADA" } });
    expect(await agendadasHoy(userId)).toBe(1);
  });

  it("jefatura asigna a tres asesores: cada asesor suma 1; el jefe (no asignado) no suma", async () => {
    const jefe = await asesor("jefe1");
    const a1 = await asesor("asg1");
    const a2 = await asesor("asg2");
    const a3 = await asesor("asg3");
    const c = await colegio("CAG4");
    // Una "reunión" asignada a 3 asesores: una fila por asesor con su responsableUserId y un grupoCalendarioId común.
    const grupo = "grupo-1";
    for (const u of [a1, a2, a3]) {
      await prisma.reunion.create({ data: { colegioId: c, responsableUserId: u.userId, fecha: FECHA, createdAt: FECHA, asunto: "x", estado: "PROGRAMADA", grupoCalendarioId: grupo } });
    }
    expect(await agendadasHoy(a1.userId)).toBe(1);
    expect(await agendadasHoy(a2.userId)).toBe(1);
    expect(await agendadasHoy(a3.userId)).toBe(1);
    expect(await agendadasHoy(jefe.userId)).toBe(0); // el jefe creó pero no es responsable
  });

  it("REUNIONES_AGENDADAS usa America/Lima para asignar el día (por createdAt)", async () => {
    const { userId } = await asesor("ag6");
    const c = await colegio("CAG6");
    // 2026-06-25T04:00Z = 2026-06-24 23:00 Lima → pertenece al día 24, no al 25.
    await reunion(c, userId, "PROGRAMADA", { createdAt: new Date("2026-06-25T04:00:00Z") });
    const dia24 = await agendadasHoy(userId); // FECHA = 2026-06-24
    const [dia25] = await computeFilasCore({ db: prisma, periodicidad: "DIARIA", fecha: new Date("2026-06-25T15:00:00Z"), userId, ahora: new Date("2026-06-25T16:00:00Z") }, [meta({ metricaCode: "REUNIONES_AGENDADAS", tipoMedicion: "CANTIDAD", valorObjetivo: 4 })]);
    expect(dia24).toBe(1);
    expect(dia25.resultado).toBe(0);
  });

  it("una reunión con varias inducciones cuenta una sola vez", async () => {
    const { userId } = await asesor("ag5");
    const c = await colegio("CAG5");
    const diag = await prisma.diagnostico.create({ data: { colegioId: c, estado: "FINALIZADO", escalaSnapshot: [], valorMaximoEscala: 4, finalizadoAt: FECHA } });
    const plan = await prisma.planRecuperacion.create({ data: { colegioId: c, diagnosticoId: diag.id, estado: "EN_PROGRESO", vigente: true } });
    const r = await prisma.reunion.create({ data: { colegioId: c, responsableUserId: userId, fecha: FECHA, createdAt: FECHA, asunto: "x", estado: "PROGRAMADA" } });
    for (const code of ["I1", "I2"]) {
      const ind = await prisma.planInduccion.create({ data: { planId: plan.id, code, nombre: code } });
      await prisma.reunionInduccion.create({ data: { reunionId: r.id, planInduccionId: ind.id } });
    }
    expect(await agendadasHoy(userId)).toBe(1); // 2 inducciones, sigue siendo 1 reunión
  });

  it("fuente en construcción → SIN_DATOS (sin datos ficticios)", async () => {
    const { userId } = await asesor("a5");
    // USO_MODULOS aún no tiene fuente (resolver no disponible) → SIN_DATOS.
    const [usoModulos] = await computeFilasCore({ db: prisma, periodicidad: "DIARIA", fecha: FECHA, userId, ahora: AHORA_ABIERTO }, [meta({ code: "USO", periodicidad: "DIARIA", tipoMedicion: "INDICADOR", valorObjetivo: 5, metricaCode: "USO_MODULOS" })]);
    expect(usoModulos.estado).toBe("SIN_DATOS");
    expect(usoModulos.resultado).toBeNull();
  });

  it("cierre de periodo idempotente: dos ejecuciones simultáneas → un solo snapshot", async () => {
    const { userId } = await asesor("a6");
    const c = await colegio("C6");
    for (let i = 0; i < 4; i++) await reunion(c, userId, "PROGRAMADA");
    await prisma.meta.create({ data: { code: "REUNIONES_AGENDADAS", nombre: "Reuniones agendadas", periodicidad: "DIARIA", tipoMedicion: "CANTIDAD", unidad: "reuniones", metricaCode: "REUNIONES_AGENDADAS", valorObjetivo: 4, alcance: "ROL", rolCode: "ASESOR" } });

    await Promise.allSettled([
      cerrarPeriodoCore(prisma, { periodicidad: "DIARIA", fecha: FECHA, ahora: AHORA_CERRADO }),
      cerrarPeriodoCore(prisma, { periodicidad: "DIARIA", fecha: FECHA, ahora: AHORA_CERRADO }),
    ]);
    const snaps = await prisma.metaPeriodoSnapshot.count({ where: { metaCode: "REUNIONES_AGENDADAS" } });
    expect(snaps).toBe(1); // sin duplicados
  });

  it("el snapshot no cambia si luego se modifica la meta (histórico inmutable)", async () => {
    const { userId } = await asesor("a7");
    const c = await colegio("C7");
    for (let i = 0; i < 4; i++) await reunion(c, userId, "PROGRAMADA");
    const m = await prisma.meta.create({ data: { code: "REUNIONES_AGENDADAS", nombre: "Reuniones agendadas", periodicidad: "DIARIA", tipoMedicion: "CANTIDAD", unidad: "reuniones", metricaCode: "REUNIONES_AGENDADAS", valorObjetivo: 4, alcance: "ROL", rolCode: "ASESOR" } });
    await cerrarPeriodoCore(prisma, { periodicidad: "DIARIA", fecha: FECHA, ahora: AHORA_CERRADO });
    const snapAntes = await prisma.metaPeriodoSnapshot.findFirstOrThrow({ where: { metaCode: "REUNIONES_AGENDADAS" } });
    // Se cambia el objetivo de la meta.
    await prisma.meta.update({ where: { id: m.id }, data: { valorObjetivo: 99 } });
    const snapDespues = await prisma.metaPeriodoSnapshot.findFirstOrThrow({ where: { id: snapAntes.id } });
    expect(Number(snapDespues.valorObjetivo)).toBe(4); // congelado
  });
});
