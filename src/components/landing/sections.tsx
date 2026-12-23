"use client";

import { motion } from "motion/react";
import {
  ArrowRight,
  BellRing,
  KeyRound,
  Link2,
  MessageSquareText,
  MonitorPlay,
  Plus,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { LinkButton } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/card";
import { usePageAddress, usePlatformInfo, useQuote } from "@/lib/api/queries";
import { formatBRL, toMoney, toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/texts/provider";

function SectionTitle({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-bold tracking-[0.25em] text-brand-300 uppercase">{eyebrow}</p>
      <h2 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white md:text-5xl">{title}</h2>
      {children && <p className="mt-4 text-lg text-ink-400">{children}</p>}
    </div>
  );
}

const reveal = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
};

/* ------------------------------------------------------------- about */

export function About() {
  const t = useT();
  return (
    <section className="relative py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 lg:grid-cols-2">
        <motion.div {...reveal}>
          <p className="text-xs font-bold tracking-[0.25em] text-brand-300 uppercase">{t("components.landing.sections.quem-somos")}</p>
          <h2 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white md:text-5xl">
            {t.rich("components.landing.sections.apoio-do-publico-renda-de-verdade", { span: (c) => <span className="text-gradient">{c}</span> })}
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-ink-300">
            {t("components.landing.sections.a-kimpix-e-uma-plataforma-brasileira")}
          </p>
        </motion.div>
        <div className="grid gap-4">
          {[
            {
              icon: <BellRing />,
              title: t("components.landing.sections.alertas-que-animam-a-live"),
              text: t("components.landing.sections.mensagem-som-e-animacao-aparecem-na"),
            },
            {
              icon: <MonitorPlay />,
              title: t("components.landing.sections.pronto-para-o-obs"),
              text: t("components.landing.sections.adicione-uma-fonte-de-navegador-e"),
            },
            {
              icon: <ShieldCheck />,
              title: t("components.landing.sections.seus-dados-protegidos"),
              text: t("components.landing.sections.nos-intermediamos-cada-transacao-seu-cpf"),
            },
          ].map((f, k) => (
            <motion.div
              key={f.title}
              {...reveal}
              transition={{ delay: k * 0.08 }}
              className="group flex gap-4 rounded-2xl border border-white/8 bg-ink-900/60 p-5 transition hover:border-brand-400/30 hover:bg-ink-900"
            >
              <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-400/10 text-brand-300 transition group-hover:scale-110 [&_svg]:size-6">
                {f.icon}
              </div>
              <div>
                <h3 className="font-semibold text-white">{f.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-400">{f.text}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- how it works */

export function HowItWorks() {
  const t = useT();
  const pageAddress = usePageAddress();
  const steps = [
    { icon: <KeyRound />, title: t("components.landing.sections.crie-sua-conta"), text: t("components.landing.sections.cadastre-se-confirme-o-e-mail") },
    { icon: <Link2 />, title: t("components.landing.sections.ative-sua-pagina"), text: t("components.landing.sections.escolha-seu-endereco-kimpix-doar-voce", { pageAddress: pageAddress(t("components.landing.sections.seu-canal")) }) },
    { icon: <MessageSquareText />, title: t("components.landing.sections.receba-com-alerta"), text: t("components.landing.sections.cada-pix-com-mensagem-aparece-na") },
    { icon: <Wallet />, title: t("components.landing.sections.saque-quando-quiser"), text: t("components.landing.sections.o-saldo-fica-na-sua-carteira") },
  ];
  return (
    <section id="como-funciona" className="scroll-mt-20 border-y border-white/6 bg-ink-900/40 py-28">
      <div className="mx-auto max-w-7xl px-5">
        <SectionTitle eyebrow={t("components.site.header.como-funciona")} title={t("components.landing.sections.do-cadastro-ao-saque-em-4")}>
          {t("components.landing.sections.uma-solucao-completa-para-receber-apoio")}
        </SectionTitle>
        <div className="mt-16 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, k) => (
            <motion.div
              key={s.title}
              {...reveal}
              transition={{ delay: k * 0.08 }}
              className="relative rounded-2xl border border-white/8 bg-ink-950/70 p-6"
            >
              <span className="absolute top-5 right-6 font-display text-5xl font-extrabold text-white/5">0{k + 1}</span>
              <div className="grid size-12 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-volt-500 text-ink-950 [&_svg]:size-6">
                {s.icon}
              </div>
              <h3 className="mt-5 font-display text-xl font-bold text-white">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-400">{s.text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- features bento */

export function Features() {
  const t = useT();
  const pageAddress = usePageAddress();
  const { data: info } = usePlatformInfo();
  return (
    <section id="recursos" className="scroll-mt-20 py-28">
      <div className="mx-auto max-w-7xl px-5">
        <SectionTitle eyebrow={t("components.site.header.recursos")} title={t("components.landing.sections.feito-para-quem-cria-ao-vivo")} />
        <div className="mt-16 grid auto-rows-[minmax(220px,auto)] gap-5 md:grid-cols-3">
          <Bento className="md:col-span-2" title={t("components.landing.sections.pagina-de-doacao-so-sua")} text={t("components.landing.sections.seu-nome-bio-e-redes-sociais")}>
            <div className="mt-6 flex items-center gap-3 rounded-xl border border-white/10 bg-ink-950 px-4 py-3 font-mono text-sm">
              <span className="text-ink-400">{pageAddress("")}</span>
              <span className="text-brand-300">{t("components.landing.sections.seu-canal")}</span>
              <span className="ml-auto h-5 w-0.5 animate-pulse bg-brand-300" />
            </div>
          </Bento>
          <Bento title={t("components.landing.sections.vozes-que-leem-a-mensagem")} text={t("components.landing.sections.quem-doa-escolhe-a-voz-inclusive")} />
          <Bento title={t("components.landing.sections.seguranca-em-duas-etapas")} text={t("components.landing.sections.aplicativo-autenticador-ou-codigo-por-e")} />
          <Bento className="md:col-span-2" title={t("components.landing.sections.valores-sob-seu-controle")} text={t("components.landing.sections.defina-o-valor-minimo-de-doacao")}>
            <div className="mt-6 flex flex-wrap gap-2">
              {info?.suggestedAmounts.map((v) => (
                <span key={v} className="rounded-lg border border-brand-400/20 bg-brand-400/5 px-3 py-1.5 text-sm font-semibold text-brand-300">
                  {formatBRL(v)}
                </span>
              ))}
            </div>
          </Bento>
        </div>
      </div>
    </section>
  );
}

function Bento({ className, title, text, children }: { className?: string; title: string; text: string; children?: ReactNode }) {
  return (
    <motion.div
      {...reveal}
      className={cn(
        "group relative overflow-hidden rounded-3xl border border-white/8 bg-gradient-to-br from-ink-900 to-ink-950 p-7 transition hover:border-brand-400/25",
        className,
      )}
    >
      <div className="pointer-events-none absolute -top-20 -right-20 size-48 rounded-full bg-brand-400/10 opacity-0 blur-3xl transition group-hover:opacity-100" />
      <h3 className="relative font-display text-2xl font-bold text-white">{title}</h3>
      <p className="relative mt-2 max-w-md text-ink-400">{text}</p>
      <div className="relative">{children}</div>
    </motion.div>
  );
}

/* ------------------------------------------------------------- fee calculator (live data) */

export function Fees() {
  const t = useT();
  const { data: info, isLoading, isError } = usePlatformInfo();
  const [chosen, setChosen] = useState<string | null>(null);
  const amount = chosen ?? info?.calculator.defaultAmount ?? "";
  const quote = useQuote({ amount, enabled: !!info });

  return (
    <section id="taxas" className="scroll-mt-20 py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 lg:grid-cols-2">
        <motion.div {...reveal}>
          <p className="text-xs font-bold tracking-[0.25em] text-brand-300 uppercase">{t("components.landing.sections.taxas")}</p>
          <h2 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white md:text-5xl">
            {t.rich("components.landing.sections.transparente-do-primeiro-centavo", { span: (c) => <span className="text-gradient">{c}</span> })}
          </h2>
          <p className="mt-5 text-lg text-ink-400">
            {info
              ? t.rich("components.landing.sections.sem-mensalidade-voce-paga-so-uma", { payoutMinAmount: formatBRL(info.payoutMinAmount), strong: (c) => <strong className="text-white">{c}</strong> })
              : t("components.landing.sections.sem-mensalidade-valores-baixos")}
          </p>
          <ul className="mt-6 space-y-2 text-sm text-ink-300">
            <li>{t("components.landing.sections.doacao-minima", { minAmount: info ? formatBRL(info.donationMinAmountFloor) : "—" })}</li>
            <li>{t("components.landing.sections.doacao-maxima", { maxAmount: info ? formatBRL(info.donationMaxAmount) : "—" })}</li>
          </ul>
        </motion.div>

        <motion.div {...reveal} className="rounded-3xl border border-white/10 bg-ink-900 p-7 shadow-2xl shadow-brand-500/5">
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : isError || !info ? (
            <p className="text-sm text-ink-400">{t("components.landing.sections.nao-foi-possivel-carregar-as-taxas")}</p>
          ) : (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-ink-400">{t("components.landing.sections.se-alguem-te-mandar")}</span>
                <span className="font-display text-4xl font-extrabold text-white">{formatBRL(amount)}</span>
              </div>
              <input
                type="range"
                min={info.calculator.min}
                max={info.calculator.max}
                step={info.calculator.step}
                value={amount}
                onChange={(e) => setChosen(toMoney(Number(e.target.value)))}
                className="mt-6 w-full accent-brand-400"
                aria-label={t("components.landing.sections.valor-da-doacao")}
              />
              <div className={cn("mt-6 space-y-3 rounded-2xl bg-ink-950 p-5 text-sm transition-opacity", quote.stale && "opacity-60")}>
                <Row label={t("components.landing.sections.taxa-kimpix-min", { feePercentage: toNumber(info.feePercentage).toLocaleString("pt-BR"), feeMinAmount: formatBRL(info.feeMinAmount) })} value={quote.data ? `− ${formatBRL(quote.data.fee)}` : "—"} />
                <div className="h-px bg-white/8" />
                <Row label={t("components.landing.sections.voce-recebe")} value={quote.data ? formatBRL(quote.data.net) : "—"} strong />
              </div>
              <LinkButton href="/cadastro" className="mt-6 w-full">
                {t("components.landing.sections.quero-receber")}{" "}<ArrowRight className="size-4" />
              </LinkButton>
            </>
          )}
        </motion.div>
      </div>
    </section>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className={strong ? "font-semibold text-white" : "text-ink-400"}>{label}</span>
      <span className={strong ? "font-display text-2xl font-extrabold text-brand-300" : "text-ink-300"}>{value}</span>
    </div>
  );
}

/* ------------------------------------------------------------- FAQ */

export function Faq() {
  const t = useT();
  const faqs = [
    {
      q: t("components.landing.sections.preciso-pagar-alguma-mensalidade"),
      a: t("components.landing.sections.nao-a-kimpix-cobra-apenas-uma"),
    },
    {
      q: t("components.landing.sections.quem-doa-ve-meu-cpf-ou"),
      a: t("components.landing.sections.nunca-o-pagamento-e-feito-para"),
    },
    {
      q: t("components.landing.sections.por-que-preciso-ativar-a-verificacao"),
      a: t("components.landing.sections.para-proteger-o-seu-dinheiro-todo"),
    },
    {
      q: t("components.landing.sections.quando-posso-sacar"),
      a: t("components.landing.sections.o-valor-fica-disponivel-depois-de"),
    },
    {
      q: t("components.landing.sections.posso-trocar-o-endereco-da-minha"),
      a: t("components.landing.sections.pode-o-endereco-antigo-continua-levando"),
    },
  ];
  return (
    <section id="faq" className="scroll-mt-20 border-t border-white/6 bg-ink-900/40 py-28">
      <div className="mx-auto max-w-3xl px-5">
        <SectionTitle eyebrow={t("components.site.header.duvidas")} title={t("components.landing.sections.perguntas-frequentes")} />
        <div className="mt-12 space-y-3">
          {faqs.map((f) => (
            <details key={f.q} className="group rounded-2xl border border-white/8 bg-ink-950/70 px-6 py-5 open:border-brand-400/25">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-white">
                {f.q}
                <Plus className="size-5 shrink-0 text-brand-300 transition group-open:rotate-45" />
              </summary>
              <p className="mt-3 leading-relaxed text-ink-400">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- CTA */

export function FinalCta() {
  const t = useT();
  return (
    <section className="px-5 py-28">
      <motion.div
        {...reveal}
        className="relative mx-auto max-w-5xl overflow-hidden rounded-[2rem] border border-brand-400/20 bg-gradient-to-br from-brand-500/20 via-ink-900 to-volt-600/20 px-8 py-16 text-center"
      >
        <div className="pointer-events-none bg-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
        <h2 className="relative font-display text-4xl font-extrabold tracking-tight text-white md:text-6xl">
          {t("components.landing.sections.faca-parte-da-comunidade")}
        </h2>
        <p className="relative mx-auto mt-4 max-w-xl text-lg text-ink-300">
          {t("components.landing.sections.crie-sua-conta-em-menos-de")}
        </p>
        <div className="relative mt-9 flex flex-wrap justify-center gap-3">
          <LinkButton href="/cadastro" size="lg">
            {t("components.landing.sections.criar-minha-conta")}{" "}<ArrowRight className="size-4" />
          </LinkButton>
          <LinkButton href="/entrar" size="lg" variant="outline">
            {t("components.landing.sections.ja-tenho-conta")}
          </LinkButton>
        </div>
      </motion.div>
    </section>
  );
}
