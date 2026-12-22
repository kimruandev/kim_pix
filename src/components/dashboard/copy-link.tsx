"use client";

import { Check, Copy, ExternalLink } from "lucide-react";
import { useState } from "react";
import { useT } from "@/lib/texts/provider";

export function CopyLink({ url, href }: { url: string; href: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-ink-950 p-1.5 pl-4">
      <span className="min-w-0 flex-1 truncate font-mono text-sm text-brand-300">{url}</span>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        }}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/5 px-3 text-sm text-ink-100 hover:bg-white/10"
      >
        {copied ? <Check className="size-4 text-brand-300" /> : <Copy className="size-4" />}
        {copied ? t("components.dashboard.copy-link.copiado") : t("components.dashboard.copy-link.copiar")}
      </button>
      <a href={href} target="_blank" rel="noreferrer" className="grid size-9 place-items-center rounded-lg bg-white/5 hover:bg-white/10" aria-label={t("components.dashboard.copy-link.abrir-pagina")}>
        <ExternalLink className="size-4" />
      </a>
    </div>
  );
}
