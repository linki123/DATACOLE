import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Iniciar sesión | Sistema de Gestión de Colegios",
};

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-6 text-center">
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Iniciar sesión</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Sistema de Gestión y Recuperación de Colegios
        </p>
      </div>
      <LoginForm />
    </div>
  );
}
