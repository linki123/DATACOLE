"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/Alert";

/** Sube adjuntos a la ruta dedicada `/api/tickets/evidencias` (reutiliza StorageProvider). */
export function TicketAdjuntoUploader({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/tickets/evidencias", { method: "POST", body: new FormData(e.currentTarget) });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "No se pudo subir el adjunto.");
      } else {
        formRef.current?.reset();
        router.refresh();
      }
    } catch {
      setError("No se pudo subir el adjunto.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="ticketId" value={ticketId} />
        <input type="file" name="file" accept=".pdf,.jpg,.jpeg,.png,.webp" required className="text-xs" />
        <button type="submit" disabled={pending} className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">
          {pending ? "Subiendo…" : "Subir adjunto"}
        </button>
      </div>
      {error ? <Alert variant="error">{error}</Alert> : null}
    </form>
  );
}
