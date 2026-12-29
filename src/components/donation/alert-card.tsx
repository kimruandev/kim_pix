"use client";

import { Zap } from "lucide-react";
import type { AlertAppearance } from "@/lib/api/types";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/texts/provider";

const TEXT_SIZE: Record<AlertAppearance["textSize"], string> = { SMALL: "0.75em", MEDIUM: "1em", LARGE: "1.35em" };

/**
 * How a donation looks on stream, as the creator chose: outlined text, readable over any image, with or without
 * a color behind. Used by the overlay itself and by the previews. Everything is in em: it grows with the font
 * size of where it is.
 */
export function AlertCard({
  name,
  amount,
  message,
  appearance: look,
  preview,
}: {
  name: string;
  amount: string | number;
  message?: string | null;
  /** Missing only while the backend is older than the site: then the alert has the standard look. */
  appearance?: AlertAppearance;
  preview?: boolean;
}) {
  const t = useT();
  const highlight = look?.highlightColor ? { color: look.highlightColor } : undefined;
  return (
    <div
      className={cn("w-full text-center", look?.background === "COLOR" && "rounded-[0.6em] p-[0.8em]")}
      style={look && { fontSize: TEXT_SIZE[look.textSize], backgroundColor: look.background === "COLOR" ? withOpacity(look.backgroundColor, look.backgroundOpacity) : undefined }}
    >
      <div className={cn("outlined", look && isDark(look.textColor) && "outline-light")} style={{ color: look?.textColor ?? "white" }}>
        {look?.showIcon !== false && (
          <div data-testid="alert-icon" className="mx-auto mb-[0.4em] grid size-[2em] place-items-center rounded-full bg-gradient-to-br from-brand-300 to-volt-500 text-ink-950">
            <Zap className="size-[1em]" />
          </div>
        )}
        <p className="font-display text-[1.4em] leading-tight font-bold break-words">
          {t.rich("components.donation.alert-card.mandou", {
            name,
            amount: formatBRL(amount),
            span: [
              (c) => <span className={highlight ? undefined : "text-brand-300"} style={highlight}>{c}</span>,
              (c) => <span className={highlight ? undefined : "text-gradient"} style={highlight}>{c}</span>,
            ],
          })}
        </p>
        {message && <p className={cn("mt-[0.4em] leading-snug font-semibold break-words whitespace-pre-line", preview && "line-clamp-3")}>{message}</p>}
      </div>
    </div>
  );
}

/** #RRGGBB and a percentage as #RRGGBBAA. */
const withOpacity = (color: string, percent: number) => color + Math.round(percent * 2.55).toString(16).padStart(2, "0");

/** A dark text needs a light outline to be seen over a dark image. */
function isDark(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 < 110;
}
