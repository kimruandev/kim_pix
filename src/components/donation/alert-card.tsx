"use client";

import { Zap } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/texts/provider";

/**
 * How a donation looks on stream: no box, only outlined text, readable over any image. Used by the overlay
 * itself and by the donation page preview. Everything is in em: it grows with the font size of where it is.
 */
export function AlertCard({ name, amount, message, preview }: { name: string; amount: string | number; message?: string | null; preview?: boolean }) {
  const t = useT();
  return (
    <div className="outlined w-full text-center">
      <div className="mx-auto mb-[0.4em] grid size-[2em] place-items-center rounded-full bg-gradient-to-br from-brand-300 to-volt-500 text-ink-950">
        <Zap className="size-[1em]" />
      </div>
      <p className="font-display text-[1.4em] leading-tight font-bold break-words text-white">
        {t.rich("components.donation.alert-card.mandou", { name, amount: formatBRL(amount), span: [(c) => <span className="text-brand-300">{c}</span>, (c) => <span className="text-gradient">{c}</span>] })}
      </p>
      {message && <p className={cn("mt-[0.4em] leading-snug font-semibold break-words whitespace-pre-line text-white", preview && "line-clamp-3")}>{message}</p>}
    </div>
  );
}
