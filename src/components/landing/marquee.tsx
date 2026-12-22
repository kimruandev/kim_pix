"use client";

import { LogoMark } from "@/components/brand/logo";
import { useT } from "@/lib/texts/provider";

export function Marquee() {
  const t = useT();
  const words = [t("components.landing.marquee.pix-na-hora"), t("components.landing.marquee.alertas-ao-vivo"), t("components.landing.marquee.saque-24-7"), t("components.landing.marquee.mensagens-de-voz"), t("components.landing.marquee.privacidade"), t("components.landing.marquee.comunidade")];
  const row = [...words, ...words];
  return (
    <div className="relative -rotate-1 border-y border-brand-400/20 bg-brand-400 py-4 text-ink-950">
      <div className="flex w-max animate-marquee">
        {[0, 1].map((k) => (
          <div key={k} className="flex shrink-0 items-center" aria-hidden={k === 1}>
            {row.map((w, j) => (
              <span key={`${k}-${j}`} className="flex items-center gap-6 px-6 font-display text-2xl font-extrabold uppercase md:text-3xl">
                <LogoMark className="size-7 [&_rect]:fill-ink-950 [&_path]:stroke-brand-400" />
                {w}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
