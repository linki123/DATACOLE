import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Encabezados de seguridad estáticos (Fase 10). La Content-Security-Policy NO se
 * define aquí: se genera con nonce por request en `src/proxy.ts`. HSTS solo en
 * producción (efectivo sobre HTTPS).
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  { key: "X-Frame-Options", value: "DENY" },
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  // Salida autocontenida para Docker (genera .next/standalone).
  output: "standalone",
  // Raíz REAL del proyecto (este archivo vive en la raíz). Evita que Turbopack
  // infiera una raíz incorrecta por la presencia de un `package-lock.json` ajeno
  // en un directorio superior (p. ej. C:\Users\alvar\package-lock.json).
  // Nota: ese lockfile ajeno NO se elimina automáticamente; puede borrarse a mano
  // SOLO si se confirma que no pertenece a otro proyecto. Ver docs/PROGRESS.md.
  // Raíz REAL del proyecto (este archivo vive en la raíz). Evita que Turbopack
  // infiera una raíz incorrecta por un `package-lock.json` ajeno en un directorio
  // superior (p. ej. C:\Users\alvar\package-lock.json). Ese lockfile ajeno NO se
  // elimina automáticamente: puede borrarse a mano SOLO si se confirma que no
  // pertenece a otro proyecto.
  turbopack: {
    root: __dirname,
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
