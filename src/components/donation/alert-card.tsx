"use client";

import { Zap } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/texts/provider";

/** How a donation looks on stream. Used by the overlay itself and by the donation page preview. */
export function AlertCard({ name, amount, message, large }: { name: string; amount: string | number; message?: string | null; large?: boolean }) {
  const t = useT();
  return (
    <div
      className={cn(
        "relative w-full rounded-2xl border border-brand-400/30 bg-ink-900/92 text-center shadow-[0_0_50px_-12px] shadow-brand-400/60",
        large ? "p-8" : "p-5",
      )}
    >
      <div className={cn("mx-auto grid place-items-center rounded-full bg-gradient-to-br from-brand-300 to-volt-500 text-ink-950", large ? "mb-4 size-14" : "mb-2 size-10")}>
        <Zap className={large ? "size-7" : "size-5"} />
      </div>
      <p className={cn("font-display leading-tight font-bold break-words text-white", large ? "text-3xl" : "text-lg")}>
        {t.rich("components.donation.alert-card.mandou", { name, amount: formatBRL(amount), span: [(c) => <span className="text-brand-300">{c}</span>, (c) => <span className="text-gradient">{c}</span>] })}
      </p>
      {message && <p className={cn("break-words whitespace-pre-line text-ink-100", large ? "mt-4 text-xl leading-relaxed" : "mt-1.5 line-clamp-3 text-sm")}>{message}</p>}
    </div>
  );
}
