import Link from "next/link";
import { NotFoundState } from "@/components/ui/NotFoundState";

/** UI de página inexistente (error 404). */
export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <NotFoundState
        action={
          <Link
            href="/"
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            Volver al inicio
          </Link>
        }
      />
    </div>
  );
}
