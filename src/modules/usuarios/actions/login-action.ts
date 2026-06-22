"use server";

import { headers } from "next/headers";
import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth";
import { getClientIp } from "@/lib/request-ip";
import { consumeLogin } from "@/modules/rate-limit/services/rate-limit-service";
import { loginSchema } from "@/modules/usuarios/schemas/auth-schema";
import type { ActionResult } from "@/types";

/**
 * Server Action de login. Valida con Zod y delega en Auth.js (`signIn`).
 * Devuelve un error genérico (no revela si el correo existe). El redirect de
 * Next se relanza para que el framework navegue al dashboard.
 */
export async function loginAction(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    username: String(formData.get("username") ?? ""),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      (fieldErrors[key] ??= []).push(issue.message);
    }
    return { ok: false, error: { code: "VALIDATION", message: "Datos inválidos.", fieldErrors } };
  }

  // Rate limit ANTES del trabajo costoso de contraseña (combina IP, usuario y ambos).
  // La respuesta es genérica: no revela si el usuario existe.
  const ip = getClientIp(await headers());
  const usuarioNormalizado = parsed.data.username.trim().toLowerCase();
  const limite = await consumeLogin(ip, usuarioNormalizado);
  if (!limite.allowed) {
    return {
      ok: false,
      error: { code: "RATE_LIMITED", message: `Demasiados intentos. Inténtalo de nuevo en ~${limite.retryAfterSeconds} s.` },
    };
  }

  try {
    await signIn("credentials", {
      username: parsed.data.username,
      password: parsed.data.password,
      redirectTo: "/dashboard",
    });
    return { ok: true, data: undefined };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, error: { code: "NOT_AUTHENTICATED", message: "Credenciales inválidas." } };
    }
    throw error;
  }
}
