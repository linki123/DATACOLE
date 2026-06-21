import Link from "next/link";

/**
 * Página pública de inicio. No hereda el shell del área interna; las páginas de
 * autenticación (grupo `(auth)`, en una fase posterior) tampoco lo heredarán.
 */
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-24 text-center">
      <div className="flex flex-col items-center gap-3">
        <span className="rounded-full border border-zinc-200 px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
          Plataforma interna
        </span>
        <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl dark:text-zinc-50">
          Sistema Integral de Gestión y Recuperación de Colegios
        </h1>
        <p className="max-w-xl text-base text-zinc-600 dark:text-zinc-400">
          CRM operativo, recuperación, mesa de acuerdos y tablero de control en una sola plataforma.
        </p>
      </div>
      <Link
        href="/dashboard"
        className="rounded-md bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
      >
        Entrar al panel
      </Link>
    </main>
  );
}
