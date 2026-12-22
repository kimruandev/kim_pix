"use client";

import { initials } from "@/lib/format";
import { useT } from "@/lib/texts/provider";
import { cn } from "@/lib/utils";

/** The creator's image, or the initials of the name when there is none. */
export function CreatorAvatar({ name, url, className }: { name: string; url: string | null; className?: string }) {
  const t = useT();
  const shape = cn("size-18 shrink-0 rounded-2xl", className);
  // Served by the API already square and small: nothing for next/image to optimize.
  if (url) return <img src={url} alt={t("components.donation.creator-avatar.imagem-de", { displayName: name })} className={cn(shape, "object-cover")} />;
  return (
    <div className={cn(shape, "grid place-items-center bg-gradient-to-br from-brand-300 via-brand-500 to-volt-500 font-display text-3xl font-extrabold text-ink-950")}>
      {initials(name)}
    </div>
  );
}
