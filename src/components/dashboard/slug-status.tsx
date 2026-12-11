import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import type { SlugAvailabilityResponse } from "@/lib/api/types";
import { slugReasons } from "./use-slug-check";

export function SlugStatus({ data, checking, show }: { data?: SlugAvailabilityResponse; checking: boolean; show: boolean }) {
  if (!show) return null;
  if (checking) {
    return (
      <span className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-400">
        <Loader2 className="size-3.5 animate-spin" /> Verificando…
      </span>
    );
  }
  if (!data) return null;
  return data.available ? (
    <span className="mt-1.5 flex items-center gap-1.5 text-xs text-brand-300">
      <CheckCircle2 className="size-3.5" /> kimpix/doar/{data.slug} está disponível
    </span>
  ) : (
    <span className="mt-1.5 flex items-center gap-1.5 text-xs text-red-300">
      <XCircle className="size-3.5" /> {data.message ?? slugReasons[data.reason ?? ""] ?? "Indisponível"}
    </span>
  );
}
