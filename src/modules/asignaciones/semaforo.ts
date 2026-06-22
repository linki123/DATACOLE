export type NivelCarga = "disponible" | "proximo" | "completo";

/** Código estable de la configuración del semáforo por defecto (Fase 10). */
export const CODE_SEMAFORO_DEFAULT = "ASESOR_CARGA_DEFAULT";

/** Umbral por defecto (% del máximo) si no hay configuración persistida. */
export const UMBRAL_PROXIMO_DEFAULT = 90;

/**
 * Semáforo de carga (función pura). Recibe la configuración vigente (umbral en %)
 * y devuelve tres resultados:
 *  - `completo`: porcentaje ≥ 100% (usados ≥ máximo) o máximo no válido;
 *  - `proximo`: porcentaje ≥ umbral y < 100%;
 *  - `disponible`: porcentaje < umbral.
 *
 * No valida la configuración: confía en que `umbralProximoPorcentaje` ya fue
 * validado (0 < umbral < 100) al persistirse (ver semaforo-config-service).
 */
export function nivelCarga(usados: number, max: number, umbralProximoPorcentaje: number): NivelCarga {
  if (max <= 0 || usados >= max) {
    return "completo";
  }
  if (usados >= max * (umbralProximoPorcentaje / 100)) {
    return "proximo";
  }
  return "disponible";
}
