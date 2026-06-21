import { LoadingState } from "@/components/ui/LoadingState";

/** UI de carga a nivel de raíz (React Suspense boundary). */
export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <LoadingState />
    </div>
  );
}
