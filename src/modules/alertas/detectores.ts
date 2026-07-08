import type { DbClient } from "@/lib/db";
import { construirDedupeKey, type TipoAlerta } from "@/modules/alertas/tipos";
import type { CondicionAlerta, ReglaRow, Severidad } from "@/modules/alertas/repositories/alerta-repository";

const HORA_MS = 3_600_000;

/**
 * Detecta todas las condiciones de alerta vigentes (solo para tipos con regla
 * ACTIVA). Condiciones según los requisitos; las ventanas "próximo" usan
 * `anticipacionHoras` de la regla. PLAN_ATRASADO = `fechaObjetivo` pasada (no
 * "sin avance en ventana": no hay modelo fiable de última actualización).
 */
export async function detectarCondiciones(db: DbClient, ahora: Date, reglas: ReglaRow[]): Promise<CondicionAlerta[]> {
  const byTipo = new Map<TipoAlerta, ReglaRow>(reglas.map((r) => [r.tipo, r]));
  const activa = (t: TipoAlerta) => byTipo.get(t)?.activa === true;
  const sev = (t: TipoAlerta): Severidad => byTipo.get(t)?.severidad ?? "ADVERTENCIA";
  const ventanaFin = (t: TipoAlerta) => new Date(ahora.getTime() + (byTipo.get(t)?.anticipacionHoras ?? 0) * HORA_MS);
  const out: CondicionAlerta[] = [];
  const push = (
    tipo: TipoAlerta,
    entidadTipo: string,
    entidadId: string,
    colegioId: string | null,
    fechaRelevante: Date | null,
    titulo: string,
    descripcion: string,
    responsableUserId: string | null,
    metadata: Record<string, unknown> | null = null,
  ) => {
    out.push({ tipo, entidadTipo, entidadId, colegioId, fechaRelevante, severidad: sev(tipo), titulo, descripcion, responsableUserId, metadata, dedupeKey: construirDedupeKey(tipo, entidadId, fechaRelevante) });
  };

  // ---- Reuniones ----
  if (activa("REUNION_PROXIMA") || activa("SEGUIMIENTO_VENCIDO")) {
    const reuniones = await db.reunion.findMany({
      where: { deletedAt: null, estado: { in: ["PROGRAMADA", "REALIZADA"] } },
      select: { id: true, asunto: true, colegioId: true, responsableUserId: true, fecha: true, proximaFecha: true, estado: true },
    });
    const finReunion = ventanaFin("REUNION_PROXIMA");
    for (const r of reuniones) {
      if (activa("REUNION_PROXIMA") && r.estado === "PROGRAMADA" && r.fecha >= ahora && r.fecha <= finReunion) {
        push("REUNION_PROXIMA", "REUNION", r.id, r.colegioId, r.fecha, "Reunión próxima", `Reunión: ${r.asunto}`, r.responsableUserId);
      }
      if (activa("SEGUIMIENTO_VENCIDO") && r.proximaFecha && r.proximaFecha < ahora) {
        push("SEGUIMIENTO_VENCIDO", "REUNION", r.id, r.colegioId, r.proximaFecha, "Seguimiento vencido", `Seguimiento de: ${r.asunto}`, r.responsableUserId);
      }
    }
  }

  // ---- Acuerdos ----
  if (activa("ACUERDO_PROXIMO") || activa("ACUERDO_VENCIDO")) {
    const acuerdos = await db.acuerdo.findMany({
      where: { deletedAt: null, estado: { in: ["PENDIENTE", "EN_PROGRESO"] }, fechaLimite: { not: null } },
      select: { id: true, descripcion: true, colegioId: true, responsableUserId: true, fechaLimite: true, reunionId: true },
    });
    const finAcuerdo = ventanaFin("ACUERDO_PROXIMO");
    for (const a of acuerdos) {
      const fl = a.fechaLimite as Date;
      const meta = { reunionId: a.reunionId };
      if (activa("ACUERDO_VENCIDO") && fl < ahora) {
        push("ACUERDO_VENCIDO", "ACUERDO", a.id, a.colegioId, fl, "Acuerdo vencido", `Acuerdo: ${a.descripcion.slice(0, 140)}`, a.responsableUserId, meta);
      } else if (activa("ACUERDO_PROXIMO") && fl >= ahora && fl <= finAcuerdo) {
        push("ACUERDO_PROXIMO", "ACUERDO", a.id, a.colegioId, fl, "Acuerdo por vencer", `Acuerdo: ${a.descripcion.slice(0, 140)}`, a.responsableUserId, meta);
      }
    }
  }

  // Los criterios de inducción son una checklist sin fechas: no generan alertas por
  // criterio. El atraso de la ruta se cubre con PLAN_ATRASADO (fecha objetivo del plan).

  // ---- Planes atrasados ----
  if (activa("PLAN_ATRASADO")) {
    const planes = await db.planRecuperacion.findMany({
      where: { deletedAt: null, estado: { in: ["ABIERTO", "EN_PROGRESO"] }, fechaObjetivo: { not: null, lt: ahora } },
      select: { id: true, colegioId: true, responsableUserId: true, fechaObjetivo: true },
    });
    for (const p of planes) {
      push("PLAN_ATRASADO", "PLAN", p.id, p.colegioId, p.fechaObjetivo, "Ruta de inducciones atrasada", "La ruta superó su fecha objetivo.", p.responsableUserId);
    }
  }

  // ---- Uso de módulos (M20): bajo uso / reducción sobre el ÚLTIMO periodo por colegio+módulo ----
  if (activa("USO_BAJO") || activa("USO_REDUCCION")) {
    const cfg = await db.configuracionUsoModulo.findUnique({ where: { code: "DEFAULT" } });
    const umbralBajo = cfg?.umbralBajoUso ?? 10;
    const umbralRed = cfg?.variacionReduccion ?? 10;
    const rows = await db.usoModuloPeriodo.findMany({ where: { deletedAt: null }, select: { id: true, colegioId: true, moduloId: true, moduloNombre: true, anio: true, mes: true, cantidadUso: true } });
    const porClave = new Map<string, typeof rows>();
    for (const r of rows) {
      const k = `${r.colegioId}:${r.moduloId}`;
      (porClave.get(k) ?? porClave.set(k, []).get(k)!).push(r);
    }
    for (const arr of porClave.values()) {
      arr.sort((a, b) => b.anio - a.anio || b.mes - a.mes);
      const latest = arr[0];
      const prev = arr[1];
      const periodo = `${latest.anio}-${String(latest.mes).padStart(2, "0")}`;
      if (activa("USO_BAJO") && latest.cantidadUso < umbralBajo) {
        push("USO_BAJO", "USO_MODULO", latest.id, latest.colegioId, null, "Bajo uso de módulo", `${latest.moduloNombre} (${periodo}): ${latest.cantidadUso} ops < umbral ${umbralBajo}`, null);
      }
      if (activa("USO_REDUCCION") && prev && prev.cantidadUso > 0) {
        const variacion = ((latest.cantidadUso - prev.cantidadUso) / prev.cantidadUso) * 100;
        if (variacion <= -umbralRed) {
          push("USO_REDUCCION", "USO_MODULO", latest.id, latest.colegioId, null, "Reducción de uso de módulo", `${latest.moduloNombre} (${periodo}): ${prev.cantidadUso} → ${latest.cantidadUso} ops`, null);
        }
      }
    }
  }

  return out;
}
