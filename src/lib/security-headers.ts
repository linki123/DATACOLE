/**
 * Construcción de la Content-Security-Policy con nonce (Fase 10).
 *
 * Sigue la receta oficial de Next.js 16 (proxy + nonce). En PRODUCCIÓN los scripts
 * usan `'nonce-...' 'strict-dynamic'` (sin `'unsafe-inline'` ni `'unsafe-eval'`).
 * En desarrollo se añade `'unsafe-eval'` porque React lo necesita para el HMR.
 *
 * Excepción documentada: `style-src` incluye `'unsafe-inline'`. Tailwind y Recharts
 * (atributos `style` en SVG) generan estilos en línea, y los ATRIBUTOS `style` no
 * admiten nonce en CSP. Esto no afecta a `script-src`, que permanece estricto.
 *
 * Para un despliegue gradual y seguro: arrancar con `CSP_REPORT_ONLY=true`
 * (modo observación), verificar en el navegador (login, navegación, gráficos,
 * formularios, descargas) y luego aplicar en modo forzado (sin la variable).
 */

function isDev(): boolean {
  return process.env.NODE_ENV !== "production";
}

export function generateNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}

export function buildCsp(nonce: string): string {
  const dev = isDev();
  const directivas = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ];
  return directivas.join("; ");
}

export function cspHeaderName(): "Content-Security-Policy" | "Content-Security-Policy-Report-Only" {
  return process.env.CSP_REPORT_ONLY === "true" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy";
}
