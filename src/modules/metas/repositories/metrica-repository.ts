import type { DbClient } from "@/lib/db";
import type { Rango } from "@/modules/metas/periodo";

/**
 * Contexto de cálculo de una métrica. `userId` distinto de null restringe a la
 * actividad realizada por ESE usuario (atribución por autor/responsable, §17).
 * `colegioIds` (si se pasa) acota a la cartera de un asesor para métricas de estado.
 */
export type MetricaCtx = {
  db: DbClient;
  rango: Rango;
  userId: string | null;
  colegioIds?: string[] | null;
};

const enRango = (r: Rango) => ({ gte: r.inicio, lt: r.fin });

// --- Reuniones (clave: reunionId; estados contabilizados por separado) ---

/**
 * Reuniones AGENDADAS en el periodo: una fila por asesor (la copia con su
 * `responsableUserId`), contadas por **`createdAt`** (cuándo se agendó), NO por la fecha
 * de la reunión. Así, una reunión creada hoy para una fecha futura cuenta hoy. Una
 * cancelada queda fuera (estado no incluido). El conteo es por filas: una reunión con
 * varias inducciones cuenta una vez, y con `grupoCalendarioId` cada asesor suma una.
 */
export async function reunionesAgendadas(ctx: MetricaCtx): Promise<number> {
  return ctx.db.reunion.count({
    where: {
      deletedAt: null,
      createdAt: enRango(ctx.rango),
      estado: { in: ["PROGRAMADA", "CONFIRMADA", "REALIZADA", "REPROGRAMADA"] }, // agendadas = no canceladas
      ...(ctx.userId ? { responsableUserId: ctx.userId } : {}),
    },
  });
}

export async function reunionesPorEstado(ctx: MetricaCtx, estado: "REALIZADA" | "CANCELADA" | "CONFIRMADA"): Promise<number> {
  return ctx.db.reunion.count({
    where: { deletedAt: null, fecha: enRango(ctx.rango), estado, ...(ctx.userId ? { responsableUserId: ctx.userId } : {}) },
  });
}

/** Reprogramaciones registradas en el periodo (historial real, atribuidas a quien reprogramó). */
export async function reprogramaciones(ctx: MetricaCtx): Promise<number> {
  return ctx.db.reunionReprogramacion.count({
    where: { createdAt: enRango(ctx.rango), ...(ctx.userId ? { reprogramadaPorUserId: ctx.userId } : {}) },
  });
}

// --- Cuentas (DISTINCT colegioId por periodo, sin doble conteo) ---

/**
 * Revisiones a colegios: colegios DISTINTOS con al menos una `RevisionColegio` válida
 * en el periodo (por asesor cuando `userId` está presente). Cuentan SIN_CAMBIOS y
 * CON_CAMBIOS; un mismo colegio cuenta una sola vez. Fuente EXCLUSIVA: la revisión
 * explícita registrada desde el diagnóstico. NUNCA se infiere de reuniones.
 */
export async function revisionesColegios(ctx: MetricaCtx): Promise<number> {
  const rows = await ctx.db.revisionColegio.groupBy({
    by: ["colegioId"],
    where: {
      revisadaAt: enRango(ctx.rango),
      ...(ctx.userId ? { asesorUserId: ctx.userId } : {}),
    },
  });
  return rows.length;
}

/** Cuenta asesorada: reunión REALIZADA con resultado en el periodo (§7/§11). */
export async function cuentasAsesoradas(ctx: MetricaCtx): Promise<number> {
  const rows = await ctx.db.reunion.groupBy({
    by: ["colegioId"],
    where: {
      deletedAt: null,
      fecha: enRango(ctx.rango),
      estado: "REALIZADA",
      resultado: { not: null },
      ...(ctx.userId ? { responsableUserId: ctx.userId } : {}),
    },
  });
  return rows.length;
}

// --- Métricas de estado (cartera actual): críticas, sin contacto, inducciones ---

/** Colegios cuya CARTERA ACTUAL pertenece al asesor (asignación vigente) o todos (global). */
async function colegioIdsDeAlcance(ctx: MetricaCtx): Promise<string[] | null> {
  if (ctx.colegioIds) return ctx.colegioIds;
  if (!ctx.userId) return null; // global
  const asignaciones = await ctx.db.asignacionColegio.findMany({
    where: { activo: true, deletedAt: null, asesorProfile: { userId: ctx.userId, deletedAt: null } },
    select: { colegioId: true },
  });
  return asignaciones.map((a) => a.colegioId);
}

/** Colegios (en alcance) cuyo último diagnóstico finalizado es de nivel CRITICO. */
export async function cuentasCriticas(ctx: MetricaCtx): Promise<number> {
  const ids = await colegioIdsDeAlcance(ctx);
  const colegios = await ctx.db.colegio.findMany({
    where: { deletedAt: null, ...(ids ? { id: { in: ids } } : {}) },
    select: {
      id: true,
      diagnosticos: {
        where: { estado: "FINALIZADO", deletedAt: null },
        orderBy: { finalizadoAt: "desc" },
        take: 1,
        select: { nivelCode: true },
      },
    },
  });
  return colegios.filter((c) => c.diagnosticos[0]?.nivelCode === "CRITICO").length;
}

// --- Uso de módulos (M20): fuente real UsoModuloPeriodo; SIN_DATOS si no hay registros ---

function mesDeRango(rango: Rango): { anio: number; mes: number } {
  const mid = new Date((rango.inicio.getTime() + rango.fin.getTime()) / 2);
  return { anio: mid.getUTCFullYear(), mes: mid.getUTCMonth() + 1 };
}
function mesAnterior(anio: number, mes: number): { anio: number; mes: number } {
  return mes === 1 ? { anio: anio - 1, mes: 12 } : { anio, mes: mes - 1 };
}
async function umbralesUso(db: DbClient): Promise<{ bajoUso: number; minAdopcion: number; incr: number; red: number }> {
  const c = await db.configuracionUsoModulo.findUnique({ where: { code: "DEFAULT" } });
  return { bajoUso: c?.umbralBajoUso ?? 10, minAdopcion: c?.porcentajeMinAdopcion ?? 30, incr: c?.variacionIncremento ?? 10, red: c?.variacionReduccion ?? 10 };
}
async function usoWhereBase(ctx: MetricaCtx, anio: number, mes: number) {
  const ids = await colegioIdsDeAlcance(ctx);
  return { deletedAt: null, anio, mes, ...(ids ? { colegioId: { in: ids } } : {}) };
}

/** Operaciones de uso agregadas en el periodo (módulos más utilizados → total). */
export async function usoOperacionesTotales(ctx: MetricaCtx): Promise<number | null> {
  const { anio, mes } = mesDeRango(ctx.rango);
  const where = await usoWhereBase(ctx, anio, mes);
  const total = await ctx.db.usoModuloPeriodo.count({ where });
  if (total === 0) return null;
  const agg = await ctx.db.usoModuloPeriodo.aggregate({ where, _sum: { cantidadUso: true } });
  return agg._sum.cantidadUso ?? 0;
}

/** Módulos con adopción promedio por debajo del mínimo configurado. */
export async function usoMenorAdopcion(ctx: MetricaCtx): Promise<number | null> {
  const { anio, mes } = mesDeRango(ctx.rango);
  const where = await usoWhereBase(ctx, anio, mes);
  const total = await ctx.db.usoModuloPeriodo.count({ where });
  if (total === 0) return null;
  const { minAdopcion } = await umbralesUso(ctx.db);
  const grupos = await ctx.db.usoModuloPeriodo.groupBy({ by: ["moduloId"], where, _avg: { porcentajeUso: true } });
  return grupos.filter((g) => (g._avg.porcentajeUso ?? 0) < minAdopcion).length;
}

/** Colegios con al menos un módulo por debajo del umbral de bajo uso. */
export async function cuentasBajoUso(ctx: MetricaCtx): Promise<number | null> {
  const { anio, mes } = mesDeRango(ctx.rango);
  const where = await usoWhereBase(ctx, anio, mes);
  const total = await ctx.db.usoModuloPeriodo.count({ where });
  if (total === 0) return null;
  const { bajoUso } = await umbralesUso(ctx.db);
  const grupos = await ctx.db.usoModuloPeriodo.groupBy({ by: ["colegioId"], where: { ...where, cantidadUso: { lt: bajoUso } } });
  return grupos.length;
}

/** (colegio,módulo) con variación al alza/baja vs. el mes anterior según el umbral. */
async function variacionUso(ctx: MetricaCtx, sentido: "incremento" | "reduccion"): Promise<number | null> {
  const { anio, mes } = mesDeRango(ctx.rango);
  const where = await usoWhereBase(ctx, anio, mes);
  const total = await ctx.db.usoModuloPeriodo.count({ where });
  if (total === 0) return null;
  const prev = mesAnterior(anio, mes);
  const ids = await colegioIdsDeAlcance(ctx);
  const baseScope = ids ? { colegioId: { in: ids } } : {};
  const [actual, anterior, umbrales] = await Promise.all([
    ctx.db.usoModuloPeriodo.findMany({ where: { deletedAt: null, anio, mes, ...baseScope }, select: { colegioId: true, moduloId: true, cantidadUso: true } }),
    ctx.db.usoModuloPeriodo.findMany({ where: { deletedAt: null, anio: prev.anio, mes: prev.mes, ...baseScope }, select: { colegioId: true, moduloId: true, cantidadUso: true } }),
    umbralesUso(ctx.db),
  ]);
  const prevMap = new Map(anterior.map((r) => [`${r.colegioId}:${r.moduloId}`, r.cantidadUso]));
  const umbral = sentido === "incremento" ? umbrales.incr : umbrales.red;
  let cuenta = 0;
  for (const a of actual) {
    const base = prevMap.get(`${a.colegioId}:${a.moduloId}`);
    if (base === undefined || base === 0) continue; // sin periodo comparable
    const variacion = ((a.cantidadUso - base) / base) * 100;
    if (sentido === "incremento" && variacion >= umbral) cuenta++;
    if (sentido === "reduccion" && variacion <= -umbral) cuenta++;
  }
  return cuenta;
}
export const usoIncremento = (ctx: MetricaCtx) => variacionUso(ctx, "incremento");
export const usoReduccion = (ctx: MetricaCtx) => variacionUso(ctx, "reduccion");

/** Colegios (en alcance) sin interacción válida (reunión no cancelada) en `dias`. */
export async function cuentasSinContacto(ctx: MetricaCtx, dias: number): Promise<number> {
  const ids = await colegioIdsDeAlcance(ctx);
  const limite = new Date(ctx.rango.fin.getTime() - dias * 86_400_000);
  const colegios = await ctx.db.colegio.findMany({
    where: { deletedAt: null, activo: true, ...(ids ? { id: { in: ids } } : {}) },
    select: {
      id: true,
      reuniones: {
        where: { deletedAt: null, estado: { not: "CANCELADA" }, fecha: { gte: limite } },
        select: { id: true },
        take: 1,
      },
    },
  });
  return colegios.filter((c) => c.reuniones.length === 0).length;
}
