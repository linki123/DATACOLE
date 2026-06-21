import NextAuth from "next-auth";
import authConfig from "@/lib/auth.config";

// Proxy de Next.js 16 (reemplaza middleware). Usa SOLO la config edge-safe
// (sin Prisma ni bcrypt): redirección optimista al login en rutas protegidas.
// La autorización real se verifica en servidor (ver src/lib/permissions.ts).
// Nota: Next.js 16 exige exportar una función (default o `proxy`); por eso se
// exporta `auth` como default en vez de `export const { auth: proxy } = ...`.
const { auth } = NextAuth(authConfig);

export default auth;

export const config = {
  matcher: ["/dashboard/:path*"],
};
