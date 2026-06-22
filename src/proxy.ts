import { NextResponse } from "next/server";
import NextAuth from "next-auth";
import authConfig from "@/lib/auth.config";
import { buildCsp, cspHeaderName, generateNonce } from "@/lib/security-headers";

// Proxy de Next.js 16 (reemplaza middleware). Usa SOLO la config edge-safe
// (sin Prisma ni bcrypt). Dos responsabilidades:
//  1) CSP con nonce + propagación del nonce a Next (encabezado de request) — Fase 10.
//  2) Redirección optimista al login en el área protegida (/dashboard).
// La autorización REAL se verifica siempre en servidor (src/lib/permissions.ts).
const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const nonce = generateNonce();
  const csp = buildCsp(nonce);
  const headerName = cspHeaderName();

  // Redirección optimista: el área /dashboard exige sesión.
  const isLoggedIn = Boolean(req.auth?.user);
  if (req.nextUrl.pathname.startsWith("/dashboard") && !isLoggedIn) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }

  // Propaga el nonce a Next (request) y fija la CSP en la respuesta.
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set(headerName, csp);

  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set(headerName, csp);
  return res;
});

export const config = {
  // Aplica a todas las páginas excepto API, estáticos e imágenes; ignora prefetches.
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
