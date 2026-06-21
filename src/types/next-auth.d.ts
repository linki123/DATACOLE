import type { DefaultSession } from "next-auth";

// Extiende los tipos de Auth.js con datos informativos de sesión.
// `id` y `roleId` son informativos; la autorización real consulta la BD.
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      roleId?: string;
    } & DefaultSession["user"];
  }

  interface User {
    roleId?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    roleId?: string;
  }
}
