import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn(), requireUser: vi.fn(), requireRole: vi.fn() }));
import { crearBorradorCore, guardarRespuestasCore } from "@/modules/diagnosticos/services/diagnostico-service";
import { registrarRevisionCore } from "@/modules/diagnosticos/services/revision-service";
import { revisionesColegios } from "@/modules/metas/repositories/metrica-repository";
import { computeFilasCore } from "@/modules/metas/services/meta-report-service";
import { rangoDia } from "@/modules/metas/periodo";

const suite = hasTestDb ? describe : describe.skip;
const ESCALA = [
  { code: "AD", etiqueta: "AD", valor: 4, orden: 1 },
  { code: "A", etiqueta: "A", valor: 3, orden: 2 },
  { code: "B", etiqueta: "B", valor: 2, orden: 3 },
  { code: "C", etiqueta: "C", valor: 0, orden: 4 },
];
// Miércoles 10:00 Lima (día hábil; la meta diaria aplica).
const FECHA = new Date("2026-06-24T15:00:00Z");
const AHORA = new Date("2026-06-24T16:00:00Z");
const rangoAmplio = { inicio: new Date("2020-01-01T00:00:00Z"), fin: new Date("2100-01-01T00:00:00Z") };

suite("Revisión de colegio — registro explícito y meta diaria", () => {
  const prisma = getTestPrisma();
  let seq = 0;

  async function user(name: string): Promise<string> {
    seq++;
    const role = await prisma.role.create({ data: { code: `R-${seq}`, name: `Rol ${seq}`, isSystem: false } });
    const u = await prisma.user.create({ data: { username: `u${seq}`, name, passwordHash: "x", isActive: true, roleId: role.id } });
    return u.id;
  }
  async function catalogo() {
    for (const c of ESCALA) await prisma.calificacion.create({ data: { code: c.code, etiqueta: c.etiqueta, valor: c.valor, orden: c.orden, activo: true } });
    const modulo = await prisma.moduloDiagnostico.create({ data: { code: "FIN", nombre: "Finanzas", activo: true, orden: 1 } });
    for (const [i, code] of ["PAGOS", "FACT"].entries()) {
      await prisma.criterioDiagnostico.create({ data: { code, moduloId: modulo.id, nombre: code, peso: 1, orden: i, activo: true } });
    }
    for (const r of [
      { code: "CRITICO", nombre: "Crítico", min: "0.00", max: "49.99", orden: 4 },
      { code: "REGULAR", nombre: "Regular", min: "50.00", max: "74.99", orden: 3 },
      { code: "BUENO", nombre: "Bueno", min: "75.00", max: "89.99", orden: 2 },
      { code: "EXCELENTE", nombre: "Excelente", min: "90.00", max: "100.00", orden: 1 },
    ]) {
      await prisma.rangoSalud.create({ data: { code: r.code, nombre: r.nombre, minPorcentaje: r.min, maxPorcentaje: r.max, orden: r.orden, activo: true } });
    }
  }
  async function colegio(nombre: string): Promise<string> {
    return (await prisma.colegio.create({ data: { nombre, activo: true } })).id;
  }
  async function baseFinalizada(colegioId: string, notas: Record<string, string>): Promise<string> {
    const d = await prisma.diagnostico.create({
      data: {
        colegioId, estado: "FINALIZADO", escalaSnapshot: ESCALA, valorMaximoEscala: 4, porcentaje: 50, nivelCode: "REGULAR", nivelNombre: "Regular", finalizadoAt: new Date("2026-06-01"),
        detalles: { create: Object.entries(notas).map(([code, cal], i) => ({ criterioCode: code, criterioNombre: code, moduloCode: "FIN", moduloNombre: "Finanzas", orden: i, pesoCriterio: 1, calificacionCode: cal, valorCalificacion: ESCALA.find((e) => e.code === cal)!.valor })) },
      },
    });
    return d.id;
  }
  function metricaCtx(userId: string, rango = rangoAmplio) {
    return { db: prisma, rango, userId };
  }

  beforeEach(async () => { await truncateAll(); seq = 0; });
  afterAll(async () => { await disconnectTestPrisma(); });

  it("abrir el diagnóstico y guardar borrador NO incrementan las revisiones", async () => {
    const uid = await user("Ana");
    await catalogo();
    const c = await colegio("C1");
    await baseFinalizada(c, { PAGOS: "B", FACT: "B" });
    const borrador = await crearBorradorCore(prisma, { colegioId: c, creadoPorUserId: uid });
    await guardarRespuestasCore(prisma, { id: borrador.id, actorUserId: uid, respuestas: [{ criterioCode: "PAGOS", calificacionCode: "B" }] });
    expect(await revisionesColegios(metricaCtx(uid))).toBe(0); // sin RevisionColegio
    expect(await prisma.revisionColegio.count()).toBe(0);
  });

  it("sin cambios: pide confirmación y, al confirmar, registra SIN_CAMBIOS sin crear copia del diagnóstico", async () => {
    const uid = await user("Ana");
    await catalogo();
    const c = await colegio("C2");
    await baseFinalizada(c, { PAGOS: "B", FACT: "A" });
    const borrador = await crearBorradorCore(prisma, { colegioId: c, creadoPorUserId: uid }); // precargado = base

    const previo = await registrarRevisionCore(prisma, { id: borrador.id, asesorUserId: uid, confirmarSinCambios: false });
    expect(previo.tipo).toBe("REQUIERE_CONFIRMACION_SIN_CAMBIOS");
    expect(await prisma.revisionColegio.count()).toBe(0); // aún no se registra

    const r = await registrarRevisionCore(prisma, { id: borrador.id, asesorUserId: uid, confirmarSinCambios: true });
    expect(r.tipo).toBe("SIN_CAMBIOS");
    expect(await revisionesColegios(metricaCtx(uid))).toBe(1);
    // No se creó un nuevo diagnóstico finalizado (solo el base); el borrador se descartó.
    expect(await prisma.diagnostico.count({ where: { colegioId: c, estado: "FINALIZADO", deletedAt: null } })).toBe(1);
    expect((await prisma.diagnostico.findUnique({ where: { id: borrador.id } }))!.deletedAt).not.toBeNull();
    const rev = await prisma.revisionColegio.findFirstOrThrow();
    expect(rev.resultado).toBe("SIN_CAMBIOS");
    expect(rev.cantidadCambios).toBe(0);
    expect(rev.diagnosticoNuevoId).toBeNull();
  });

  it("con cambios: finaliza el nuevo diagnóstico y registra CON_CAMBIOS; cuenta para la meta", async () => {
    const uid = await user("Ana");
    await catalogo();
    const c = await colegio("C3");
    await baseFinalizada(c, { PAGOS: "C", FACT: "B" });
    const borrador = await crearBorradorCore(prisma, { colegioId: c, creadoPorUserId: uid });
    await guardarRespuestasCore(prisma, { id: borrador.id, actorUserId: uid, respuestas: [{ criterioCode: "PAGOS", calificacionCode: "AD" }] }); // cambio

    const r = await registrarRevisionCore(prisma, { id: borrador.id, asesorUserId: uid, confirmarSinCambios: false });
    expect(r.tipo).toBe("CON_CAMBIOS");
    expect(await revisionesColegios(metricaCtx(uid))).toBe(1);
    // El borrador quedó FINALIZADO (nuevo diagnóstico) → 2 finalizados.
    expect(await prisma.diagnostico.count({ where: { colegioId: c, estado: "FINALIZADO", deletedAt: null } })).toBe(2);
    const rev = await prisma.revisionColegio.findFirstOrThrow();
    expect(rev.resultado).toBe("CON_CAMBIOS");
    expect(rev.cantidadCambios).toBe(1);
    expect(rev.diagnosticoNuevoId).toBe(borrador.id);
  });

  it("primera revisión (sin base): todos los criterios son nuevos → CON_CAMBIOS", async () => {
    const uid = await user("Ana");
    await catalogo();
    const c = await colegio("C4");
    const borrador = await crearBorradorCore(prisma, { colegioId: c, creadoPorUserId: uid });
    await guardarRespuestasCore(prisma, { id: borrador.id, actorUserId: uid, respuestas: [{ criterioCode: "PAGOS", calificacionCode: "A" }, { criterioCode: "FACT", calificacionCode: "A" }] });
    const r = await registrarRevisionCore(prisma, { id: borrador.id, asesorUserId: uid, confirmarSinCambios: false });
    expect(r.tipo).toBe("CON_CAMBIOS");
    expect((await prisma.revisionColegio.findFirstOrThrow()).cantidadCambios).toBe(2);
  });

  it("mismo colegio revisado dos veces el mismo día: cuenta una vez en la meta; ambas en el historial", async () => {
    const uid = await user("Ana");
    await catalogo();
    const c = await colegio("C5");
    await baseFinalizada(c, { PAGOS: "C", FACT: "B" });
    // 1ª revisión con cambios.
    const b1 = await crearBorradorCore(prisma, { colegioId: c, creadoPorUserId: uid });
    await guardarRespuestasCore(prisma, { id: b1.id, actorUserId: uid, respuestas: [{ criterioCode: "PAGOS", calificacionCode: "AD" }] });
    await registrarRevisionCore(prisma, { id: b1.id, asesorUserId: uid, confirmarSinCambios: false });
    // 2ª revisión (nuevo borrador), sin cambios respecto al recién finalizado.
    const b2 = await crearBorradorCore(prisma, { colegioId: c, creadoPorUserId: uid });
    await registrarRevisionCore(prisma, { id: b2.id, asesorUserId: uid, confirmarSinCambios: true });

    expect(await prisma.revisionColegio.count({ where: { colegioId: c } })).toBe(2); // historial completo
    expect(await revisionesColegios(metricaCtx(uid))).toBe(1); // un solo colegio distinto
  });

  it("15 colegios distintos revisados → meta CUMPLIDA (≥15)", async () => {
    const uid = await user("Ana");
    for (let i = 0; i < 15; i++) {
      const c = await colegio(`C-${i}`);
      await prisma.revisionColegio.create({ data: { colegioId: c, asesorUserId: uid, resultado: i % 2 ? "SIN_CAMBIOS" : "CON_CAMBIOS", cantidadCriteriosRevisados: 2, cantidadCambios: i % 2 ? 0 : 1, revisadaAt: FECHA } });
    }
    const [fila] = await computeFilasCore({ db: prisma, periodicidad: "DIARIA", fecha: FECHA, userId: uid, ahora: AHORA }, [
      { id: "m", code: "REVISIONES_COLEGIOS_DIARIO", nombre: "Revisiones a colegios", descripcion: null, periodicidad: "DIARIA", tipoMedicion: "CANTIDAD", unidad: "colegios", valorMinimo: null, valorObjetivo: 15, valorMaximo: null, alcance: "ROL", rolCode: "ASESOR", metricaCode: "REVISIONES_COLEGIOS_DIARIO", orden: 1, activa: true },
    ]);
    expect(fila.resultado).toBe(15);
    expect(fila.estado).toBe("CUMPLIDA");
  });

  it("revisar OTRO colegio incrementa de inmediato; el mismo no vuelve a subir", async () => {
    const uid = await user("Ana");
    const c1 = await colegio("CA");
    const c2 = await colegio("CB");
    await prisma.revisionColegio.create({ data: { colegioId: c1, asesorUserId: uid, resultado: "CON_CAMBIOS", cantidadCriteriosRevisados: 1, cantidadCambios: 1, revisadaAt: FECHA } });
    expect(await revisionesColegios(metricaCtx(uid))).toBe(1);
    // Segunda revisión del MISMO colegio → sigue 1.
    await prisma.revisionColegio.create({ data: { colegioId: c1, asesorUserId: uid, resultado: "SIN_CAMBIOS", cantidadCriteriosRevisados: 1, cantidadCambios: 0, revisadaAt: FECHA } });
    expect(await revisionesColegios(metricaCtx(uid))).toBe(1);
    // Revisar OTRO colegio → 2.
    await prisma.revisionColegio.create({ data: { colegioId: c2, asesorUserId: uid, resultado: "CON_CAMBIOS", cantidadCriteriosRevisados: 1, cantidadCambios: 1, revisadaAt: FECHA } });
    expect(await revisionesColegios(metricaCtx(uid))).toBe(2);
  });

  it("aislamiento: las revisiones de un asesor no cuentan para otro", async () => {
    const a = await user("Ana");
    const b = await user("Beto");
    const c = await colegio("C6");
    await prisma.revisionColegio.create({ data: { colegioId: c, asesorUserId: a, resultado: "CON_CAMBIOS", cantidadCriteriosRevisados: 1, cantidadCambios: 1, revisadaAt: FECHA } });
    expect(await revisionesColegios(metricaCtx(a))).toBe(1);
    expect(await revisionesColegios(metricaCtx(b))).toBe(0);
  });

  it("la fecha diaria usa America/Lima (UTC-5) para asignar el día", async () => {
    const uid = await user("Ana");
    const c = await colegio("C7");
    // 2026-06-25T04:00Z = 2026-06-24 23:00 Lima → pertenece al día 24, no al 25.
    await prisma.revisionColegio.create({ data: { colegioId: c, asesorUserId: uid, resultado: "SIN_CAMBIOS", cantidadCriteriosRevisados: 1, cantidadCambios: 0, revisadaAt: new Date("2026-06-25T04:00:00Z") } });
    expect(await revisionesColegios(metricaCtx(uid, rangoDia(new Date("2026-06-24T18:00:00Z"))))).toBe(1); // día 24 Lima
    expect(await revisionesColegios(metricaCtx(uid, rangoDia(new Date("2026-06-25T18:00:00Z"))))).toBe(0); // día 25 Lima
  });

  it("doble clic (sin cambios): el segundo intento no duplica el registro", async () => {
    const uid = await user("Ana");
    await catalogo();
    const c = await colegio("C8");
    await baseFinalizada(c, { PAGOS: "B", FACT: "A" });
    const borrador = await crearBorradorCore(prisma, { colegioId: c, creadoPorUserId: uid });
    await registrarRevisionCore(prisma, { id: borrador.id, asesorUserId: uid, confirmarSinCambios: true });
    await expect(registrarRevisionCore(prisma, { id: borrador.id, asesorUserId: uid, confirmarSinCambios: true })).rejects.toThrow();
    expect(await prisma.revisionColegio.count({ where: { colegioId: c } })).toBe(1);
  });

  it("doble clic (con cambios): el segundo intento no duplica revisión ni diagnóstico", async () => {
    const uid = await user("Ana");
    await catalogo();
    const c = await colegio("C9");
    await baseFinalizada(c, { PAGOS: "C", FACT: "B" });
    const borrador = await crearBorradorCore(prisma, { colegioId: c, creadoPorUserId: uid });
    await guardarRespuestasCore(prisma, { id: borrador.id, actorUserId: uid, respuestas: [{ criterioCode: "PAGOS", calificacionCode: "AD" }] });
    await registrarRevisionCore(prisma, { id: borrador.id, asesorUserId: uid, confirmarSinCambios: false });
    await expect(registrarRevisionCore(prisma, { id: borrador.id, asesorUserId: uid, confirmarSinCambios: false })).rejects.toThrow();
    expect(await prisma.revisionColegio.count({ where: { colegioId: c } })).toBe(1);
    expect(await prisma.diagnostico.count({ where: { colegioId: c, estado: "FINALIZADO", deletedAt: null } })).toBe(2); // base + 1 nuevo
  });
});
