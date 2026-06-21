export type NivelCarga = "disponible" | "proximo" | "completo";

/**
 * Semáforo de carga (función pura). Umbrales: disponible (<90% del máximo),
 * próximo (≥90% y < máximo), completo (≥ máximo). Para máx. 50: 0–44 disponible,
 * 45–49 próximo, 50 completo.
 *
 * NOTA: estos umbrales deberán volverse configurables desde la UI (Configuración)
 * en una fase posterior (registrado en docs/PROGRESS.md).
 */
export function nivelCarga(usados: number, max: number): NivelCarga {
  if (max <= 0 || usados >= max) {
    return "completo";
  }
  if (usados >= max * 0.9) {
    return "proximo";
  }
  return "disponible";
}
