"use client";

import { motion } from "motion/react";
import { ArrowRight, Heart, Mic, Sparkles, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { LinkButton } from "@/components/ui/button";
import { useMe } from "@/lib/api/queries";
import { formatBRL } from "@/lib/format";
import { useT } from "@/lib/texts/provider";

export function Hero() {
  const t = useT();
  const { data: me } = useMe();
  const demoAlerts = [
    { name: t("components.landing.hero.lu-games"), amount: formatBRL(25), msg: t("components.landing.hero.bora-que-hoje-sai-o-boss") },
    { name: t("components.landing.hero.pedrotv"), amount: formatBRL(10), msg: t("components.landing.hero.primeira-vez-aqui-que-live-boa") },
    { name: t("components.landing.hero.marina"), amount: formatBRL(50), msg: t("components.landing.hero.pro-cafe-da-madrugada") },
    { name: t("components.landing.hero.anon-42"), amount: formatBRL(5), msg: t("components.landing.hero.manda-um-salve-pro-chat") },
  ];
  const [i, setI] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setI((v) => v + 1), 3200);
    return () => clearInterval(timer);
  }, []);
  const a = demoAlerts[i % demoAlerts.length];

  return (
    <section className="relative overflow-hidden pt-32 pb-20 md:pt-40 md:pb-28">
      {/* backdrop */}
      <div className="pointer-events-none bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="pointer-events-none animate-pulse-glow absolute -top-40 left-1/2 h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-brand-500/20 blur-[140px]" />
      <div className="pointer-events-none animate-pulse-glow absolute top-40 -right-40 h-[420px] w-[420px] rounded-full bg-volt-600/25 blur-[120px] [animation-delay:1.5s]" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-5 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 rounded-full border border-brand-400/25 bg-brand-400/8 px-3.5 py-1.5 text-xs font-semibold text-brand-300"
          >
            <Sparkles className="size-3.5" />{" "}{t("components.landing.hero.pix-alertas-ao-vivo-para-criadores")}
          </motion.div>

          <h1 className="mt-6 font-display text-5xl leading-[0.95] font-extrabold tracking-tight text-white uppercase sm:text-6xl xl:text-7xl">
            {[t("components.landing.hero.receba"), t("components.landing.hero.alerte"), t("components.landing.hero.evolua")].map((w, k) => (
              <motion.span
                key={w}
                className={k === 2 ? "text-gradient block" : "block"}
                initial={{ opacity: 0, y: 30, filter: "blur(8px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ delay: 0.1 + k * 0.12, type: "spring", bounce: 0.3 }}
              >
                {w}
              </motion.span>
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="mt-6 max-w-lg text-lg leading-relaxed text-ink-300"
          >
            {t("components.landing.hero.seu-publico-manda-um-pix-com")}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65 }}
            className="mt-9 flex flex-wrap gap-3"
          >
            {!me && (
              <LinkButton href="/cadastro" size="lg">
                {t("components.landing.hero.comecar-gratis")}{" "}<ArrowRight className="size-4" />
              </LinkButton>
            )}
            <LinkButton href="/#como-funciona" size="lg" variant="outline">
              {t("components.landing.hero.saiba-mais")}
            </LinkButton>
          </motion.div>
        </div>

        {/* illustration of a live stream with an alert */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94, rotate: -2 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ delay: 0.3, type: "spring", bounce: 0.25 }}
          className="relative"
        >
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-ink-800 via-ink-900 to-ink-950 shadow-2xl shadow-brand-500/10">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(20,217,187,0.18),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(168,85,247,0.22),transparent_55%)]" />
            <div className="absolute top-4 left-4 flex items-center gap-2 rounded-md bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">
              <span className="size-1.5 animate-pulse rounded-full bg-white" />{" "}{t("components.landing.hero.ao-vivo")}
            </div>
            <div className="absolute top-4 right-4 rounded-md bg-black/40 px-2 py-0.5 text-[11px] text-ink-300">{t("components.landing.hero.1-284-assistindo")}</div>

            <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center px-6">
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 24, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", bounce: 0.45 }}
                className="w-full max-w-sm rounded-2xl border border-brand-400/30 bg-ink-950/85 p-5 text-center shadow-[0_0_60px_-10px] shadow-brand-400/50 backdrop-blur"
              >
                <div className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-gradient-to-br from-brand-300 to-volt-500 text-ink-950">
                  <Zap className="size-6" />
                </div>
                <p className="font-display text-lg font-bold text-white">
                  {t.rich("components.landing.hero.mandou", { name: a.name, amount: a.amount, span: [(c) => <span className="text-brand-300">{c}</span>, (c) => <span className="text-gradient">{c}</span>] })}
                </p>
                <p className="mt-1.5 text-sm text-ink-300">{a.msg}</p>
              </motion.div>
            </div>
          </div>

          <FloatingChip className="-top-5 -left-5 [--r:-8deg]" icon={<Heart className="size-4" />} label={`+ ${formatBRL(15)}`} />
          <FloatingChip className="-right-4 -bottom-6 [--r:6deg] [animation-delay:2s]" icon={<Mic className="size-4" />} label={t("components.landing.hero.mensagem-de-voz")} />
        </motion.div>
      </div>
    </section>
  );
}

function FloatingChip({ className, icon, label }: { className: string; icon: React.ReactNode; label: string }) {
  return (
    <div
      className={`animate-float glass absolute flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white shadow-xl ${className}`}
    >
      <span className="grid size-7 place-items-center rounded-lg bg-brand-400/15 text-brand-300">{icon}</span>
      {label}
    </div>
  );
}
