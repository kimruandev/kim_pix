"use client";

import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { BadgeCheck, Heart, Info, QrCode, UserRound, Zap } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { SocialLinks } from "@/components/social";
import { Button, LinkButton } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/card";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { isApiError } from "@/lib/api/client";
import { publicApi } from "@/lib/api/endpoints";
import { qk, usePlatformInfo } from "@/lib/api/queries";
import { computeFee, formatBRL, toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const presets = [5, 10, 20, 50, 100];

export default function DonatePage() {
  const { slug } = useParams<{ slug: string }>();
  const recipient = useQuery({
    queryKey: qk.publicRecipient(slug),
    queryFn: () => publicApi.recipient(slug),
    retry: (n, e) => !(isApiError(e) && e.status === 404) && n < 2,
  });
  const { data: info } = usePlatformInfo();

  // Old slug: the API answers with the canonical one, so update the address bar without reloading.
  useEffect(() => {
    const canonical = recipient.data?.slug;
    if (canonical && canonical !== slug) window.history.replaceState(null, "", `/doar/${canonical}`);
  }, [recipient.data?.slug, slug]);

  const [amount, setAmount] = useState("10");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [payFee, setPayFee] = useState(false);

  const r = recipient.data;
  const value = toNumber(amount);
  const min = toNumber(r?.minDonationAmount ?? info?.donationMinAmountFloor ?? 1);
  const max = toNumber(r?.maxDonationAmount ?? info?.donationMaxAmount ?? 5000);
  const maxChars = info?.messageMaxChars ?? 500;
  const { fee, net } = info ? computeFee(value, info.feePercentage, info.feeMinAmount) : { fee: 0, net: value };
  const total = payFee ? value + fee : value;
  const amountError = value && value < min ? `O valor mínimo é ${formatBRL(min)}` : value > max ? `O valor máximo é ${formatBRL(max)}` : null;

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-[420px] bg-gradient-to-b from-brand-500/20 via-volt-600/10 to-transparent" />
      <div className="bg-grid absolute inset-x-0 top-0 h-[420px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />

      <header className="relative mx-auto flex h-18 max-w-6xl items-center justify-between px-5">
        <Logo />
        <LinkButton href="/cadastro" variant="outline" size="sm">
          Crie sua página
        </LinkButton>
      </header>

      <main className="relative mx-auto max-w-6xl px-5 pt-6 pb-20">
        {recipient.isLoading ? (
          <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
            <Skeleton className="h-[560px] rounded-3xl" />
            <Skeleton className="h-[360px] rounded-3xl" />
          </div>
        ) : recipient.isError ? (
          <NotFound notFound={isApiError(recipient.error) && recipient.error.status === 404} />
        ) : r ? (
          <div className="grid items-start gap-8 lg:grid-cols-[1.2fr_1fr]">
            {/* ------------------------------------------------ form */}
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-3xl border border-white/10 bg-ink-900/90 p-6 shadow-2xl shadow-black/40 backdrop-blur md:p-8"
            >
              <div className="flex items-center gap-4">
                <div className="grid size-18 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-300 via-brand-500 to-volt-500 font-display text-3xl font-extrabold text-ink-950">
                  {r.displayName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h1 className="flex items-center gap-2 truncate font-display text-3xl font-extrabold text-white">
                    {r.displayName}
                    {r.verified && <BadgeCheck className="size-6 shrink-0 text-brand-300" aria-label="Verificado" />}
                  </h1>
                  <p className="text-sm text-ink-400">kimpix/doar/{r.slug}</p>
                </div>
              </div>
              {r.bio && <p className="mt-5 leading-relaxed whitespace-pre-line text-ink-300">{r.bio}</p>}
              <div className="mt-5">
                <SocialLinks links={r.socialLinks} />
              </div>

              <div className="my-7 h-px bg-white/8" />

              <form
                className="space-y-5"
                onSubmit={(e) => {
                  e.preventDefault();
                }}
              >
                <Field label="Valor" error={amountError ?? undefined} hint={`Mínimo ${formatBRL(min)} · máximo ${formatBRL(max)}`}>
                  <div className="mb-3 flex flex-wrap gap-2">
                    {presets
                      .filter((p) => p >= min && p <= max)
                      .map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setAmount(String(p))}
                          className={cn(
                            "rounded-xl border px-4 py-2 text-sm font-semibold transition",
                            value === p
                              ? "border-brand-400 bg-brand-400 text-ink-950"
                              : "border-white/10 bg-ink-850 text-ink-100 hover:border-brand-400/50",
                          )}
                        >
                          R$ {p}
                        </button>
                      ))}
                  </div>
                  <div className="relative">
                    <span className="absolute top-1/2 left-4 -translate-y-1/2 font-semibold text-ink-400">R$</span>
                    <Input
                      inputMode="decimal"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
                      className="h-14 pl-12 font-display text-2xl font-bold"
                      aria-invalid={!!amountError}
                    />
                  </div>
                </Field>

                <Field label="Seu nome" htmlFor="donor" hint="Deixe em branco para aparecer como anônimo.">
                  <div className="relative">
                    <UserRound className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-400" />
                    <Input id="donor" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} className="pl-11" placeholder="Anônimo" />
                  </div>
                </Field>

                <Field label="Mensagem" htmlFor="msg" hint={`${message.length}/${maxChars}`}>
                  <Textarea
                    id="msg"
                    value={message}
                    maxLength={maxChars}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={`Deixe um recado para ${r.displayName}…`}
                  />
                </Field>

                {info && (
                  <div className="space-y-3 rounded-2xl border border-white/8 bg-ink-950/70 p-4 text-sm">
                    <Checkbox
                      checked={payFee}
                      onChange={(e) => setPayFee(e.target.checked)}
                      label={
                        <>
                          Quero pagar a taxa ({formatBRL(fee)}) para {r.displayName} receber o valor integral
                        </>
                      }
                    />
                    <div className="flex justify-between text-ink-400">
                      <span>{r.displayName} recebe</span>
                      <span className="font-semibold text-white">{formatBRL(payFee ? value : net)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-semibold text-white">Total a pagar</span>
                      <span className="font-display text-xl font-extrabold text-brand-300">{formatBRL(total)}</span>
                    </div>
                  </div>
                )}

                <Button type="submit" size="lg" className="w-full" disabled title="O pagamento via Pix ainda não está disponível na API">
                  <QrCode className="size-5" /> Gerar Pix
                </Button>
                <p className="flex items-start gap-2 text-xs text-ink-400">
                  <Info className="mt-0.5 size-3.5 shrink-0" />
                  O pagamento via Pix chega na próxima versão da API. Por enquanto esta página mostra o perfil e simula o alerta.
                </p>
              </form>
            </motion.section>

            {/* ------------------------------------------------ live preview */}
            <motion.aside initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="lg:sticky lg:top-6">
              <p className="mb-3 text-xs font-bold tracking-[0.2em] text-ink-400 uppercase">Prévia do alerta na live</p>
              <div className="relative grid aspect-video place-items-center overflow-hidden rounded-3xl border border-white/10 bg-ink-950 p-5">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(20,217,187,0.15),transparent_50%),radial-gradient(circle_at_80%_90%,rgba(168,85,247,0.2),transparent_50%)]" />
                <AnimatePresence mode="popLayout">
                  <motion.div
                    key={`${value}-${name}`}
                    initial={{ opacity: 0, scale: 0.9, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ type: "spring", bounce: 0.4 }}
                    className="relative w-full max-w-xs rounded-2xl border border-brand-400/30 bg-ink-900/90 p-5 text-center shadow-[0_0_50px_-12px] shadow-brand-400/60"
                  >
                    <div className="mx-auto mb-2 grid size-10 place-items-center rounded-full bg-gradient-to-br from-brand-300 to-volt-500 text-ink-950">
                      <Zap className="size-5" />
                    </div>
                    <p className="font-display text-lg leading-tight font-bold text-white">
                      <span className="text-brand-300">{name.trim() || "Anônimo"}</span> mandou{" "}
                      <span className="text-gradient">{formatBRL(value)}</span>
                    </p>
                    <p className="mt-1.5 line-clamp-3 text-sm break-words text-ink-300">{message || "Sua mensagem aparece aqui ✨"}</p>
                  </motion.div>
                </AnimatePresence>
              </div>
              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-white/8 bg-ink-900/70 p-4 text-sm text-ink-400">
                <Heart className="size-4 shrink-0 text-brand-300" />
                Seus dados de pagamento não são compartilhados com o criador.
              </div>
            </motion.aside>
          </div>
        ) : null}
      </main>
    </div>
  );
}

function NotFound({ notFound }: { notFound: boolean }) {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="font-display text-8xl font-extrabold text-white/10">404</p>
      <h1 className="mt-4 font-display text-3xl font-bold text-white">{notFound ? "Página não encontrada" : "Algo deu errado"}</h1>
      <p className="mt-3 text-ink-400">
        {notFound
          ? "Este criador não existe ou não está recebendo doações no momento."
          : "Não foi possível carregar esta página. Tente novamente em instantes."}
      </p>
      <Link href="/" className="mt-8 inline-block text-brand-300 hover:underline">
        Voltar para o início
      </Link>
    </div>
  );
}
