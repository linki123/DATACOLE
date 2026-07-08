/**
 * Rutas y selección de la Ruta de Inducciones. La página dinámica trabaja a nivel de
 * PLAN (`/recuperacion/[id]`, donde `id = PlanRecuperacion.id`). Una inducción concreta
 * (`PlanInduccion.id`) viaja SIEMPRE en el query `?induccion=`, NUNCA como segmento de
 * ruta. Centralizar aquí los enlaces evita el 404 de enviar `planInduccionId` como si
 * fuera `planId`.
 */

/** Detalle de la Ruta de Inducciones de un plan (nivel PLAN). Usado por «Abrir ruta completa». */
export function rutaInducciones(planId: string): string {
  return `/recuperacion/${planId}`;
}

/** Enlace a una inducción: el PLAN en la ruta + la inducción en el query (no al revés). */
export function enlaceInduccion(planId: string, planInduccionId: string): string {
  return `${rutaInducciones(planId)}?induccion=${planInduccionId}`;
}

/**
 * Inducción seleccionada dentro de un plan a partir del query `induccion`. Si el id no
 * pertenece al plan (o está vacío), se IGNORA el parámetro y se devuelve la primera
 * inducción: la navegación nunca lanza ni provoca 404. `null` si el plan no tiene
 * inducciones. La validación es por PERTENENCIA: solo se acepta un id presente en la
 * lista de inducciones del plan solicitado.
 */
export function seleccionarInduccion<T extends { id: string }>(
  inducciones: ReadonlyArray<T>,
  selId: string | null | undefined,
): T | null {
  if (selId) {
    const match = inducciones.find((i) => i.id === selId);
    if (match) return match;
  }
  return inducciones[0] ?? null;
}
