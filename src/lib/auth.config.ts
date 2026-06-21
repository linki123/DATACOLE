import type { NextAuthConfig } from "next-auth";

/**
 * Configuración base de Auth.js, **edge-safe**: no importa Prisma ni bcrypt.
 * La usa `src/proxy.ts` (solo redirección optimista) y la extiende `src/lib/auth.ts`
 * con el proveedor Credentials. La autorización real se verifica en servidor
 * (ver `src/lib/permissions.ts`).
 */
const authConfig = {
  pages: {
    signIn: "/login",
  },
  // Los providers reales (Credentials) se añaden en src/lib/auth.ts (runtime Node).
  providers: [],
  callbacks: {
    // Comprobación optimista para el proxy: exige sesión en el área (dashboard).
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = Boolean(auth?.user);
      const isOnDashboard = nextUrl.pathname.startsWith("/dashboard");
      if (isOnDashboard) {
        return isLoggedIn;
      }
      return true;
    },
  },
} satisfies NextAuthConfig;

export default authConfig;
