"use client";

import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import type { SlugAvailabilityResponse } from "@/lib/api/types";
import { usePageAddress } from "@/lib/api/queries";
import { useT } from "@/lib/texts/provider";

export function SlugStatus({ data, checking, show }: { data?: SlugAvailabilityResponse; checking: boolean; show: boolean }) {
  const t = useT();
  const pageAddress = usePageAddress();
  if (!show) return null;
  if (checking) {
    return (
      <span className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-400">
        <Loader2 className="size-3.5 animate-spin" />{" "}{t("components.dashboard.slug-status.verificando")}
      </span>
    );
  }
  if (!data) return null;
  return data.available ? (
    <span className="mt-1.5 flex items-center gap-1.5 text-xs text-brand-300">
      <CheckCircle2 className="size-3.5" /> {t("components.dashboard.slug-status.esta-disponivel", { pageAddress: pageAddress(data.slug) })}
    </span>
  ) : (
    <span className="mt-1.5 flex items-center gap-1.5 text-xs text-red-300">
      <XCircle className="size-3.5" /> {data.message ?? t("components.dashboard.slug-status.indisponivel")}
    </span>
  );
}
