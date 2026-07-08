import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { disconnectTestPrisma, getTestPrisma, hasTestDb, truncateAll } from "@/test/integration-db";

vi.mock("@/lib/permissions", () => ({
  requirePermission: vi.fn(),
  requireUser: vi.fn(),
  requireRole: vi.fn(),
}));
import {
  agregarInduccionCore,
  asegurarPlanColegioEnTx,
  cambiarComentarioCore,
  cambiarCompletadoCore,
  cambiarEstadoCore,
  generarPlanEnTx,
  repararPlanesIncompletosCore,
} from "@/modules/recuperacion/services/plan-service";
import { registrarReporteCore } from "@/modules/recuperacion/services/reporte-induccion-service";
import * as evidenciaRepo from "@/modules/evidencias/repositories/evidencia-repository";

const suite = hasTestDb ? describe : describe.skip;

suite("Recuperación — integración con PostgreSQL", () => {
  const prisma = getTestPrisma();

  async function createColegio(nombre: string): Promise<string> {
    const c = await prisma.colegio.create({ data: { nombre, activo: true } });
    return c.id;
  }

  async function asignarAsesor(colegioId: string, username: string): Promise<string> {
    const role = await prisma.role.create({ data: { code: `R-${username}`, name: `Asesor ${username}`, isSystem: true } });
    const user = await prisma.user.create({ data: { username, name: username, passwordHash: "x", roleId: role.id, isActive: true } });
    const profile = await prisma.asesorProfile.create({ data: { userId: user.id, maxColegios: 50 } });
    await prisma.asignacionColegio.create({ data: { asesorProfileId: profile.id, colegioId, activo: true } });
    return user.id;
  }

  async function createDiagnosticoFinalizado(colegioId: string, nivelCode: string | null): Promise<string> {
    const d = await prisma.diagnostico.create({
      data: { colegioId, estado: "FINALIZADO", escalaSnapshot: [], valorMaximoEscala: 4, nivelCode, nivelNombre: nivelCode, finalizadoAt: new Date() },
    });
    return d.id;
  }

  async function createInduccionConTareas(): Promise<string> {
    const ind = await prisma.induccion.create({
      data: { code: "ONB", nombre: "Onboarding", activo: true, tareas: { create: [{ titulo: "Tarea A", orden: 0, peso: 1 }, { titulo: "Tarea B", orden: 1, peso: 1 }] } },
    });
    return ind.id;
  }

  async function createInduccionOficial(code: string, opts?: { activo?: boolean; tareas?: number }): Promise<string> {
    const n = opts?.tareas ?? 1;
    const ind = await prisma.induccion.create({
      data: {
        code,
        nombre: `Inducción ${code}`,
        descripcion: `Desc ${code}`,
        activo: opts?.activo ?? true,
        orden: 0,
        tareas: { create: Array.from({ length: n }, (_, i) => ({ titulo: `T${code}-${i}`, orden: i, peso: 1 })) },
      },
    });
    return ind.id;
  }

  beforeEach(async () => {
    await truncateAll();
  });
  afterAll(async () => {
    await disconnectTestPrisma();
  });

  it("un colegio recibe un plan operativo (con TODAS las inducciones activas + tareas; las inactivas no)", async () => {
    await createInduccionOficial("AAA", { tareas: 2 });
    await createInduccionOficial("BBB", { tareas: 1 });
    await createInduccionOficial("CCC", { activo: false, tareas: 1 });
    const colegioId = await createColegio("Colegio A");
    const { id, creado } = await asegurarPlanColegioEnTx(prisma, { colegioId, actorUserId: null });
    expect(creado).toBe(true);
    const plan = await prisma.planRecuperacion.findUniqueOrThrow({ where: { id } });
    expect(plan.estado).toBe("EN_PROGRESO");
    expect(plan.vigente).toBe(true);
    expect(plan.diagnosticoId).toBeNull(); // el plan existe sin diagnóstico

    const inds = await prisma.planInduccion.findMany({ where: { planId: id, deletedAt: null }, select: { code: true, descripcion: true, _count: { select: { tareas: true } } } });
    expect(inds.map((i) => i.code).sort()).toEqual(["AAA", "BBB"]); // CCC inactiva no se copia
    expect(inds.find((i) => i.code === "AAA")?._count.tareas).toBe(2);
    expect(inds.find((i) => i.code === "AAA")?.descripcion).toBe("Desc AAA"); // snapshot de descripción
  });

  it("idempotente por colegio: asegurar dos veces no duplica el plan", async () => {
    const colegioId = await createColegio("Colegio B");
    const r1 = await asegurarPlanColegioEnTx(prisma, { colegioId, actorUserId: null });
    const r2 = await asegurarPlanColegioEnTx(prisma, { colegioId, actorUserId: null });
    expect(r1.creado).toBe(true);
    expect(r2.creado).toBe(false);
    expect(r2.id).toBe(r1.id);
    expect(await prisma.planRecuperacion.count({ where: { colegioId, vigente: true } })).toBe(1);
  });

  it("finalizar un diagnóstico NO crea un segundo plan: enlaza el último al plan existente", async () => {
    const colegioId = await createColegio("Colegio C");
    const { id: planId } = await asegurarPlanColegioEnTx(prisma, { colegioId, actorUserId: null });
    const diag = await createDiagnosticoFinalizado(colegioId, "REGULAR");
    const r = await prisma.$transaction((tx) => generarPlanEnTx(tx, { colegioId, diagnosticoId: diag, nivelCode: "REGULAR", actorUserId: null }));
    expect(r.creado).toBe(false);
    expect(r.planId).toBe(planId);
    expect(await prisma.planRecuperacion.count({ where: { colegioId, vigente: true } })).toBe(1);
    expect((await prisma.planRecuperacion.findUniqueOrThrow({ where: { id: planId } })).diagnosticoId).toBe(diag); // enlazado, sin duplicar
  });

  it("dos creaciones concurrentes para el mismo colegio → un solo plan", async () => {
    const colegioId = await createColegio("Colegio D");
    await Promise.allSettled([
      asegurarPlanColegioEnTx(prisma, { colegioId, actorUserId: null }),
      asegurarPlanColegioEnTx(prisma, { colegioId, actorUserId: null }),
    ]);
    expect(await prisma.planRecuperacion.count({ where: { colegioId, vigente: true } })).toBe(1);
  });

  it("fija como responsable al asesor con asignación activa; sin asesor queda sin responsable", async () => {
    const colegioId = await createColegio("Con asesor");
    const userId = await asignarAsesor(colegioId, "ases-r");
    const { id } = await asegurarPlanColegioEnTx(prisma, { colegioId, actorUserId: null });
    expect((await prisma.planRecuperacion.findUniqueOrThrow({ where: { id } })).responsableUserId).toBe(userId);

    const colegio2 = await createColegio("Sin asesor");
    const { id: id2 } = await asegurarPlanColegioEnTx(prisma, { colegioId: colegio2, actorUserId: null });
    expect((await prisma.planRecuperacion.findUniqueOrThrow({ where: { id: id2 } })).responsableUserId).toBeNull();
  });

  it("cambiar la plantilla NO altera el plan ya creado (snapshots independientes)", async () => {
    const induccionId = await createInduccionOficial("DDD", { tareas: 2 });
    const colegioId = await createColegio("Indep");
    const { id: planId } = await asegurarPlanColegioEnTx(prisma, { colegioId, actorUserId: null });
    const pi = await prisma.planInduccion.findFirstOrThrow({ where: { planId, code: "DDD" } });
    const tareasAntes = await prisma.tareaPlan.count({ where: { planInduccionId: pi.id, deletedAt: null } });

    await prisma.induccion.update({ where: { id: induccionId }, data: { nombre: "RENOMBRADA" } });
    await prisma.tareaInduccion.updateMany({ where: { induccionId }, data: { deletedAt: new Date() } });
    await prisma.tareaInduccion.create({ data: { induccionId, titulo: "Nueva plantilla", orden: 9, peso: 1 } });

    const piDespues = await prisma.planInduccion.findUniqueOrThrow({ where: { id: pi.id } });
    expect(piDespues.nombre).toBe("Inducción DDD"); // snapshot intacto
    expect(await prisma.tareaPlan.count({ where: { planInduccionId: pi.id, deletedAt: null } })).toBe(tareasAntes);
  });

  it("reparación idempotente: crea plan a colegios sin uno y agrega inducciones oficiales faltantes", async () => {
    const sinPlan = await createColegio("Sin plan");
    await createInduccionOficial("EEE", { tareas: 2 });
    await createInduccionOficial("FFF", { tareas: 1 });

    const r1 = await repararPlanesIncompletosCore(prisma, null);
    expect(r1.planesCreados).toBe(1);
    const plan = await prisma.planRecuperacion.findFirstOrThrow({ where: { colegioId: sinPlan, vigente: true } });
    expect(await prisma.planInduccion.count({ where: { planId: plan.id, deletedAt: null } })).toBe(2);

    // Idempotente: no crea ni agrega nada en una segunda corrida.
    const r2 = await repararPlanesIncompletosCore(prisma, null);
    expect(r2.planesCreados).toBe(0);
    expect(r2.induccionesAgregadas).toBe(0);
  });

  it("recalcula el progreso (criterios completados/total) al marcar un criterio; desmarcar lo revierte", async () => {
    const colegioId = await createColegio("Colegio E");
    const userId = await asignarAsesor(colegioId, "ases-e"); // autor real (FK de auditoría)
    const { id: planId } = await asegurarPlanColegioEnTx(prisma, { colegioId, actorUserId: null });
    const induccionId = await createInduccionConTareas();
    const { id: planInduccionId } = await agregarInduccionCore(prisma, { planId, induccionId, actorUserId: null });
    const tareas = await prisma.tareaPlan.findMany({ where: { planInduccionId, deletedAt: null }, orderBy: { orden: "asc" } });
    expect(tareas).toHaveLength(2);

    // Marcar 1 de 2 criterios → 50%; marcar NO completa automáticamente el otro.
    await cambiarCompletadoCore(prisma, { tareaId: tareas[0].id, completado: true, actorUserId: userId });
    const t0 = await prisma.tareaPlan.findUniqueOrThrow({ where: { id: tareas[0].id } });
    expect(t0.completado).toBe(true);
    expect(t0.completadaAt).not.toBeNull();
    expect(t0.ultimaEdicionAt).not.toBeNull();
    expect(t0.editadoPorUserId).toBe(userId); // autor desde la sesión
    expect((await prisma.tareaPlan.findUniqueOrThrow({ where: { id: tareas[1].id } })).completado).toBe(false);
    expect(Number((await prisma.planInduccion.findUniqueOrThrow({ where: { id: planInduccionId } })).progreso)).toBe(50);
    expect(Number((await prisma.planRecuperacion.findUniqueOrThrow({ where: { id: planId } })).progreso)).toBe(50);

    // Desmarcar → reabre el criterio (sin completadaAt) y baja el progreso.
    await cambiarCompletadoCore(prisma, { tareaId: tareas[0].id, completado: false, actorUserId: userId });
    const t0b = await prisma.tareaPlan.findUniqueOrThrow({ where: { id: tareas[0].id } });
    expect(t0b.completado).toBe(false);
    expect(t0b.completadaAt).toBeNull();
    expect(Number((await prisma.planInduccion.findUniqueOrThrow({ where: { id: planInduccionId } })).progreso)).toBe(0);
  });

  it("el comentario de un criterio: se guarda con fecha+autor y NO se borra al desmarcar", async () => {
    const colegioId = await createColegio("Comentarios");
    const jefeId = await asignarAsesor(colegioId, "jefe-com"); // autor real (FK de auditoría)
    const { id: planId } = await asegurarPlanColegioEnTx(prisma, { colegioId, actorUserId: null });
    const induccionId = await createInduccionConTareas();
    const { id: planInduccionId } = await agregarInduccionCore(prisma, { planId, induccionId, actorUserId: null });
    const [tarea] = await prisma.tareaPlan.findMany({ where: { planInduccionId, deletedAt: null }, orderBy: { orden: "asc" } });

    // Editar comentario → registra fecha y autor; no toca `completado`.
    await cambiarComentarioCore(prisma, { tareaId: tarea.id, comentario: "Datos actualizados", actorUserId: jefeId });
    const c1 = await prisma.tareaPlan.findUniqueOrThrow({ where: { id: tarea.id } });
    expect(c1.comentario).toBe("Datos actualizados");
    expect(c1.editadoPorUserId).toBe(jefeId);
    expect(c1.ultimaEdicionAt).not.toBeNull();
    expect(c1.completado).toBe(false);

    // Marcar y luego DESMARCAR: el comentario se conserva.
    await cambiarCompletadoCore(prisma, { tareaId: tarea.id, completado: true, actorUserId: jefeId });
    await cambiarCompletadoCore(prisma, { tareaId: tarea.id, completado: false, actorUserId: jefeId });
    const c2 = await prisma.tareaPlan.findUniqueOrThrow({ where: { id: tarea.id } });
    expect(c2.completado).toBe(false);
    expect(c2.comentario).toBe("Datos actualizados");
  });

  it("solo permite cerrar el plan cuando TODAS las inducciones están completas (100% + reporte mínimo)", async () => {
    const colegioId = await createColegio("Cierre");
    const userId = await asignarAsesor(colegioId, "ases-c");
    const { id: planId } = await asegurarPlanColegioEnTx(prisma, { colegioId, actorUserId: null });
    const induccionId = await createInduccionConTareas();
    const { id: piId } = await agregarInduccionCore(prisma, { planId, induccionId, actorUserId: null });
    const tareas = await prisma.tareaPlan.findMany({ where: { planInduccionId: piId } });

    // Incompleto → no cierra.
    await expect(cambiarEstadoCore(prisma, { planId, estado: "CERRADO", actorUserId: null })).rejects.toThrow();

    for (const t of tareas) await cambiarCompletadoCore(prisma, { tareaId: t.id, completado: true, actorUserId: null });
    await registrarReporteCore(prisma, { planInduccionId: piId, registroHelpdesk: "HD", capturaUrl: "https://x/c.png", acuerdosCierre: "ok", proximaAccion: "fin", proximaFecha: "2026-07-01", cerrar: true, creadoPorUserId: userId });
    await cambiarEstadoCore(prisma, { planId, estado: "CERRADO", actorUserId: null });
    const cerrado = await prisma.planRecuperacion.findUniqueOrThrow({ where: { id: planId } });
    expect(cerrado.estado).toBe("CERRADO");
    expect(cerrado.vigente).toBe(false);
    expect(cerrado.cerradoAt).not.toBeNull();
  });

  it("no permite transiciones desde un estado terminal", async () => {
    const colegioId = await createColegio("Colegio F");
    const { id: planId } = await asegurarPlanColegioEnTx(prisma, { colegioId, actorUserId: null });
    await cambiarEstadoCore(prisma, { planId, estado: "CANCELADO", actorUserId: null });
    await expect(cambiarEstadoCore(prisma, { planId, estado: "EN_PROGRESO", actorUserId: null })).rejects.toThrow();
  });

  it("una tarea no pertenece a un plan distinto (evidencias)", async () => {
    const colegioA = await createColegio("Colegio G");
    const colegioB = await createColegio("Colegio H");
    const { id: planA } = await asegurarPlanColegioEnTx(prisma, { colegioId: colegioA, actorUserId: null });
    const { id: planB } = await asegurarPlanColegioEnTx(prisma, { colegioId: colegioB, actorUserId: null });
    const induccionId = await createInduccionConTareas();
    const { id: planInduccionA } = await agregarInduccionCore(prisma, { planId: planA, induccionId, actorUserId: null });
    const tareaA = await prisma.tareaPlan.findFirstOrThrow({ where: { planInduccionId: planInduccionA } });

    expect(await evidenciaRepo.tareaPerteneceAlPlan(tareaA.id, planA, prisma)).toBe(true);
    expect(await evidenciaRepo.tareaPerteneceAlPlan(tareaA.id, planB, prisma)).toBe(false);
  });

  it("la evidencia guarda solo metadatos (sin binarios en PostgreSQL)", async () => {
    const colegioId = await createColegio("Colegio I");
    const { id: planId } = await asegurarPlanColegioEnTx(prisma, { colegioId, actorUserId: null });
    const { id } = await evidenciaRepo.createEvidencia(prisma, {
      planId,
      tareaId: null,
      nombre: "doc.pdf",
      tipoMime: "application/pdf",
      tamanoBytes: 2048,
      storageKey: "clave-aleatoria.pdf",
      subidoPorUserId: null,
    });
    const ev = await evidenciaRepo.getById(id, prisma);
    expect(ev?.storageKey).toBe("clave-aleatoria.pdf");
    expect(Object.keys(ev ?? {})).not.toContain("data");
  });
});
