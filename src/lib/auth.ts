import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import authConfig from "@/lib/auth.config";
import { verifyCredentials } from "@/modules/usuarios/services/auth-service";

/**
 * Configuración completa de Auth.js (runtime Node). Estrategia de sesión JWT
 * (obligatoria con Credentials). No usa adaptador de base de datos: el
 * `authorize` consulta la tabla User con el cliente Prisma del proyecto.
 * `roleId` en el token/sesión es solo informativo; la autorización real
 * (permisos/rol) se resuelve siempre contra la BD en `src/lib/permissions.ts`.
 */
export const { auth, handlers, signIn, signOut } = NextAuth({
  ...authConfig,
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      credentials: {
        username: { label: "Usuario", type: "text" },
        password: { label: "Contraseña", type: "password" },
      },
      async authorize(credentials) {
        const username = typeof credentials?.username === "string" ? credentials.username : "";
        const password = typeof credentials?.password === "string" ? credentials.password : "";
        const user = await verifyCredentials(username, password);
        if (!user) return null;
        return { id: user.id, name: user.name, roleId: user.roleId };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user }) {
      if (user) {
        token.roleId = (user as { roleId?: string }).roleId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.roleId = typeof token.roleId === "string" ? token.roleId : undefined;
      }
      return session;
    },
  },
});
