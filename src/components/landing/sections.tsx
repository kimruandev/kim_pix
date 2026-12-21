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
import { usePlatformInfo, useQuote } from "@/lib/api/queries";
import { formatBRL, toMoney, toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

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
  return (
    <section className="relative py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 lg:grid-cols-2">
        <motion.div {...reveal}>
          <p className="text-xs font-bold tracking-[0.25em] text-brand-300 uppercase">Quem somos</p>
          <h2 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white md:text-5xl">
            Apoio do público, <span className="text-gradient">renda de verdade.</span>
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-ink-300">
            A KimPix é uma plataforma brasileira para criadores receberem doações via Pix com segurança, rapidez e sem mostrar
            nenhum dado pessoal para quem doa.
          </p>
        </motion.div>
        <div className="grid gap-4">
          {[
            {
              icon: <BellRing />,
              title: "Alertas que animam a live",
              text: "Mensagem, som e animação aparecem na tela a cada Pix recebido.",
            },
            {
              icon: <MonitorPlay />,
              title: "Pronto para o OBS",
              text: "Adicione uma fonte de navegador e pronto: funciona no OBS e nos principais softwares de stream.",
            },
            {
              icon: <ShieldCheck />,
              title: "Seus dados protegidos",
              text: "Nós intermediamos cada transação. Seu CPF e sua chave Pix nunca aparecem para o público.",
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
  const steps = [
    { icon: <KeyRound />, title: "Crie sua conta", text: "Cadastre-se, confirme o e-mail e ative a verificação em duas etapas." },
    { icon: <Link2 />, title: "Ative sua página", text: "Escolha seu endereço kimpix/doar/voce e compartilhe com o seu público." },
    { icon: <MessageSquareText />, title: "Receba com alerta", text: "Cada Pix com mensagem aparece na sua transmissão em segundos." },
    { icon: <Wallet />, title: "Saque quando quiser", text: "O saldo fica na sua carteira e você saca via Pix, a qualquer hora." },
  ];
  return (
    <section id="como-funciona" className="scroll-mt-20 border-y border-white/6 bg-ink-900/40 py-28">
      <div className="mx-auto max-w-7xl px-5">
        <SectionTitle eyebrow="Como funciona" title="Do cadastro ao saque em 4 passos">
          Uma solução completa para receber apoio e cuidar dos seus ganhos.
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
  return (
    <section id="recursos" className="scroll-mt-20 py-28">
      <div className="mx-auto max-w-7xl px-5">
        <SectionTitle eyebrow="Recursos" title="Feito para quem cria ao vivo" />
        <div className="mt-16 grid auto-rows-[minmax(220px,auto)] gap-5 md:grid-cols-3">
          <Bento className="md:col-span-2" title="Página de doação só sua" text="Seu nome, bio e redes sociais num link curto e fácil de divulgar no chat e na bio.">
            <div className="mt-6 flex items-center gap-3 rounded-xl border border-white/10 bg-ink-950 px-4 py-3 font-mono text-sm">
              <span className="text-ink-400">kimpix.com.br/doar/</span>
              <span className="text-brand-300">seu-canal</span>
              <span className="ml-auto h-5 w-0.5 animate-pulse bg-brand-300" />
            </div>
          </Bento>
          <Bento title="Vozes que leem a mensagem" text="Quem doa escolhe a voz, inclusive de personagens. Em breve: áudio gravado pelo próprio doador." />
          <Bento title="Segurança em duas etapas" text="Aplicativo autenticador ou código por e-mail, com códigos de recuperação." />
          <Bento className="md:col-span-2" title="Valores sob seu controle" text="Defina o valor mínimo de doação e veja todas as regras e taxas vigentes no seu painel.">
            <div className="mt-6 flex flex-wrap gap-2">
              {["R$ 1", "R$ 5", "R$ 10", "R$ 20", "R$ 50", "R$ 100"].map((v) => (
                <span key={v} className="rounded-lg border border-brand-400/20 bg-brand-400/5 px-3 py-1.5 text-sm font-semibold text-brand-300">
                  {v}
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
      <div className="absolute -top-20 -right-20 size-48 rounded-full bg-brand-400/10 opacity-0 blur-3xl transition group-hover:opacity-100" />
      <h3 className="relative font-display text-2xl font-bold text-white">{title}</h3>
      <p className="relative mt-2 max-w-md text-ink-400">{text}</p>
      <div className="relative">{children}</div>
    </motion.div>
  );
}

/* ------------------------------------------------------------- fee calculator (live data) */

export function Fees() {
  const { data: info, isLoading, isError } = usePlatformInfo();
  const [amount, setAmount] = useState(20);
  const quote = useQuote({ amount: toMoney(amount), enabled: !!info });
  const max = info ? Math.min(toNumber(info.donationMaxAmount), 500) : 500;

  return (
    <section id="taxas" className="scroll-mt-20 py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 lg:grid-cols-2">
        <motion.div {...reveal}>
          <p className="text-xs font-bold tracking-[0.25em] text-brand-300 uppercase">Taxas</p>
          <h2 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white md:text-5xl">
            Transparente do <span className="text-gradient">primeiro centavo</span>.
          </h2>
          <p className="mt-5 text-lg text-ink-400">
            Sem mensalidade. Você paga só uma taxa por doação recebida, e o saque começa em{" "}
            {info ? <strong className="text-white">{formatBRL(info.payoutMinAmount)}</strong> : "valores baixos"}.
          </p>
          <ul className="mt-6 space-y-2 text-sm text-ink-300">
            <li>• Doação mínima: {info ? formatBRL(info.donationMinAmountFloor) : "—"}</li>
            <li>• Doação máxima: {info ? formatBRL(info.donationMaxAmount) : "—"}</li>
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
            <p className="text-sm text-ink-400">Não foi possível carregar as taxas agora. Verifique se a API está no ar.</p>
          ) : (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-ink-400">Se alguém te mandar</span>
                <span className="font-display text-4xl font-extrabold text-white">{formatBRL(amount)}</span>
              </div>
              <input
                type="range"
                min={Math.max(1, Math.ceil(toNumber(info.donationMinAmountFloor)))}
                max={max}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="mt-6 w-full accent-brand-400"
                aria-label="Valor da doação"
              />
              <div className={cn("mt-6 space-y-3 rounded-2xl bg-ink-950 p-5 text-sm transition-opacity", quote.stale && "opacity-60")}>
                <Row label={`Taxa KimPix (${toNumber(info.feePercentage).toLocaleString("pt-BR")}%, mín. ${formatBRL(info.feeMinAmount)})`} value={quote.data ? `− ${formatBRL(quote.data.fee)}` : "—"} />
                <div className="h-px bg-white/8" />
                <Row label="Você recebe" value={quote.data ? formatBRL(quote.data.net) : "—"} strong />
              </div>
              <LinkButton href="/cadastro" className="mt-6 w-full">
                Quero receber <ArrowRight className="size-4" />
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

const faqs = [
  {
    q: "Preciso pagar alguma mensalidade?",
    a: "Não. A KimPix cobra apenas uma porcentagem sobre cada doação recebida, com um valor mínimo por doação. As taxas vigentes aparecem nesta página e no seu painel.",
  },
  {
    q: "Quem doa vê meu CPF ou minha chave Pix?",
    a: "Nunca. O pagamento é feito para a KimPix, que repassa o valor para a sua carteira. Seus dados ficam protegidos.",
  },
  {
    q: "Por que preciso ativar a verificação em duas etapas?",
    a: "Para proteger o seu dinheiro. Todo criador precisa ter MFA ligado (aplicativo autenticador ou código por e-mail) antes de ativar a página de doação.",
  },
  {
    q: "Quando posso sacar?",
    a: "O valor fica disponível depois de um período de retenção que diminui conforme sua conta ganha histórico. A verificação de identidade é pedida só no primeiro saque.",
  },
  {
    q: "Posso trocar o endereço da minha página?",
    a: "Pode. O endereço antigo continua levando para a sua página, e há um intervalo mínimo entre trocas.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 border-t border-white/6 bg-ink-900/40 py-28">
      <div className="mx-auto max-w-3xl px-5">
        <SectionTitle eyebrow="Dúvidas" title="Perguntas frequentes" />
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
  return (
    <section className="px-5 py-28">
      <motion.div
        {...reveal}
        className="relative mx-auto max-w-5xl overflow-hidden rounded-[2rem] border border-brand-400/20 bg-gradient-to-br from-brand-500/20 via-ink-900 to-volt-600/20 px-8 py-16 text-center"
      >
        <div className="bg-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
        <h2 className="relative font-display text-4xl font-extrabold tracking-tight text-white md:text-6xl">
          Faça parte da comunidade
        </h2>
        <p className="relative mx-auto mt-4 max-w-xl text-lg text-ink-300">
          Crie sua conta em menos de um minuto e comece a receber apoio do seu público hoje.
        </p>
        <div className="relative mt-9 flex flex-wrap justify-center gap-3">
          <LinkButton href="/cadastro" size="lg">
            Criar minha conta <ArrowRight className="size-4" />
          </LinkButton>
          <LinkButton href="/entrar" size="lg" variant="outline">
            Já tenho conta
          </LinkButton>
        </div>
      </motion.div>
    </section>
  );
}
