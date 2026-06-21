import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Mi seguridad | Sistema de Gestión de Colegios" };

export default async function SeguridadPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Mi seguridad</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Cambia la contraseña de tu cuenta ({user.username}).
        </p>
      </div>
      <ChangePasswordForm />
    </div>
  );
}
