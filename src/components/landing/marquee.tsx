import { LogoMark } from "@/components/brand/logo";

const words = ["Pix na hora", "Alertas ao vivo", "Saque 24/7", "Mensagens de voz", "Privacidade", "Comunidade"];

export function Marquee() {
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
