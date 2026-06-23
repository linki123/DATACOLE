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
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-500 text-2xl font-bold text-white shadow-lg">D</span>
        <div>
          <p className="text-xl font-semibold tracking-wide text-white">DATACOLE</p>
          <p className="text-sm text-brand-200">Gestión y Recuperación de Colegios</p>
        </div>
      </div>
      <div className="surface-card animate-fade-in p-6">
        <div className="mb-5">
          <h1 className="text-lg font-semibold text-foreground">Iniciar sesión</h1>
          <p className="mt-1 text-sm text-muted">Ingresa con tus credenciales corporativas.</p>
        </div>
        <LoginForm />
      </div>
      <p className="text-center text-xs text-brand-300">© DATACOLE · Plataforma interna</p>
    </div>
  );
}
