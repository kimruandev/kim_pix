import { ExternalLink } from "lucide-react";
import type { SocialLinkResponse, SocialNetwork } from "@/lib/api/types";

export const networks: Record<SocialNetwork, { label: string; color: string; prefix: string }> = {
  TWITCH: { label: "Twitch", color: "#9146ff", prefix: "twitch.tv/" },
  KICK: { label: "Kick", color: "#53fc18", prefix: "kick.com/" },
  YOUTUBE: { label: "YouTube", color: "#ff0033", prefix: "youtube.com/@" },
  INSTAGRAM: { label: "Instagram", color: "#e1306c", prefix: "instagram.com/" },
  TIKTOK: { label: "TikTok", color: "#25f4ee", prefix: "tiktok.com/@" },
  X: { label: "X", color: "#e7e9ea", prefix: "x.com/" },
};

export function SocialLinks({ links }: { links: SocialLinkResponse[] }) {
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
            {n?.label ?? l.network}
            <span className="text-ink-400">@{l.handle.replace(/^@/, "")}</span>
            <ExternalLink className="size-3 text-ink-400 group-hover:text-white" />
          </a>
        );
      })}
    </div>
  );
}
