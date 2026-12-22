"use client";

import { ExternalLink } from "lucide-react";
import type { SocialLinkResponse, SocialNetwork } from "@/lib/api/types";
import { useT } from "@/lib/texts/provider";

/** Brand colors. The names come from the API (enum.SocialNetwork). */
export const networks: Record<SocialNetwork, { color: string }> = {
  TWITCH: { color: "#9146ff" },
  KICK: { color: "#53fc18" },
  YOUTUBE: { color: "#ff0033" },
  INSTAGRAM: { color: "#e1306c" },
  TIKTOK: { color: "#25f4ee" },
  X: { color: "#e7e9ea" },
};

export function SocialLinks({ links }: { links: SocialLinkResponse[] }) {
  const t = useT();
  if (!links.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((l) => {
        const n = networks[l.network];
        return (
          <a
            key={l.network}
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-ink-100 transition hover:border-white/25"
          >
            <span className="size-2 rounded-full" style={{ background: n?.color }} />
            {t.code("SocialNetwork", l.network)}
            <span className="text-ink-400">@{l.handle.replace(/^@/, "")}</span>
            <ExternalLink className="size-3 text-ink-400 group-hover:text-white" />
          </a>
        );
      })}
    </div>
  );
}
