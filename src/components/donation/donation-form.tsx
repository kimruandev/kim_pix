"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Heart, QrCode, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AlertCard } from "@/components/donation/alert-card";
import { resolveVoice, VoicePicker } from "@/components/donation/voice-picker";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, FormError, Input, Textarea } from "@/components/ui/form";
import { isApiError } from "@/lib/api/client";
import { donations, publicApi } from "@/lib/api/endpoints";
import { qk, useQuote } from "@/lib/api/queries";
import type { PlatformInfoResponse, PublicRecipientResponse } from "@/lib/api/types";
import { formatBRL, toMoney, toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Fields that show their own server error; anything else goes to the general error box. */
const SHOWN_FIELDS = ["amount", "donorName", "message", "receiptEmail", "acceptTerms"];

export function DonationForm({ recipient: r, info, header }: { recipient: PublicRecipientResponse; info: PlatformInfoResponse; header: ReactNode }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [amount, setAmount] = useState(() => (r.suggestedAmounts[0] ?? r.minDonationAmount).replace(".", ","));
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [payFee, setPayFee] = useState(false);
  const [voiceId, setVoiceId] = useState<string | null>(null);
  const [terms, setTerms] = useState(false);
  const [termsError, setTermsError] = useState(false);

  const value = toNumber(amount);
  const money = toMoney(value);
  const min = toNumber(r.minDonationAmount);
  const max = toNumber(r.maxDonationAmount);
  const outOfRange = value < min ? `O valor mínimo é ${formatBRL(min)}` : value > max ? `O valor máximo é ${formatBRL(max)}` : null;

  const quote = useQuote({ slug: r.slug, amount: money, donorPaysFee: payFee, enabled: !outOfRange });
  const voices = useQuery({ queryKey: qk.voices(r.slug), queryFn: () => publicApi.voices(r.slug) });
  const hasMessage = message.trim().length > 0;
  const { voice, replaced } = resolveVoice(voices.data ?? [], voiceId, value);
  const cutVoice = value < toNumber(info.voiceFullLengthMinAmount) && message.trim().length > info.voiceReducedMaxChars;

  const create = useMutation({
    mutationFn: () =>
      donations.create({
        slug: r.slug,
        amount: money,
        donorPaysFee: payFee,
        donorName: name.trim() || null,
        message: hasMessage ? message.trim() : null,
        voiceId: hasMessage ? (voice?.id ?? null) : null,
        receiptEmail: email.trim() || null,
        acceptTerms: true,
      }),
    onSuccess: (d) => {
      qc.setQueryData(qk.donation(d.token), d);
      router.push(`/doacao/${encodeURIComponent(d.token)}`);
    },
    onError: (e) => {
      if (isApiError(e, "voice-unavailable") || isApiError(e, "voice-amount-too-low")) {
        qc.invalidateQueries({ queryKey: qk.voices(r.slug) });
      }
    },
  });
  const fields = isApiError(create.error) ? create.error.fieldErrors : {};
  const general = create.error && !SHOWN_FIELDS.some((f) => fields[f]) ? errorText(create.error) : null;

  const q = outOfRange ? undefined : quote.data;
  const total = q?.total ?? money;
  const shownName = name.trim() || info.anonymousDonorName;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1.2fr_1fr]">
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="min-w-0 rounded-3xl border border-white/10 bg-ink-900/90 p-6 shadow-2xl shadow-black/40 backdrop-blur md:p-8"
      >
        {header}
        <div className="my-7 h-px bg-white/8" />
        <form
          className="space-y-5"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setTermsError(!terms);
            if (terms && !outOfRange) create.mutate();
          }}
        >
          <Field label="Valor" htmlFor="amount" error={(amount && outOfRange) || fields.amount} hint={`Mínimo ${formatBRL(min)} · máximo ${formatBRL(max)}`}>
            {r.suggestedAmounts.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {r.suggestedAmounts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={value === toNumber(p)}
                    onClick={() => setAmount(p.replace(".", ","))}
                    className={cn(
                      "cursor-pointer rounded-xl border px-4 py-2 text-sm font-semibold transition",
                      value === toNumber(p) ? "border-brand-400 bg-brand-400 text-ink-950" : "border-white/10 bg-ink-850 text-ink-100 hover:border-brand-400/50",
                    )}
                  >
                    {formatBRL(p).replace(/,00$/, "")}
                  </button>
                ))}
              </div>
            )}
            <div className="relative">
              <span className="absolute top-1/2 left-4 -translate-y-1/2 font-semibold text-ink-400">R$</span>
              <Input
                id="amount"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
                className="h-14 pl-12 font-display text-2xl font-bold"
                aria-invalid={!!(amount && outOfRange)}
              />
            </div>
          </Field>

          <Field label="Seu nome" htmlFor="donor" error={fields.donorName} hint={`Deixe em branco para aparecer como ${info.anonymousDonorName}.`}>
            <div className="relative">
              <UserRound className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-400" />
              <Input id="donor" value={name} onChange={(e) => setName(e.target.value)} maxLength={info.donorNameMaxChars} className="pl-11" placeholder={info.anonymousDonorName} />
            </div>
          </Field>

          <Field label="Mensagem (opcional)" htmlFor="msg" error={fields.message} hint={`${message.length}/${info.messageMaxChars}`}>
            <Textarea id="msg" value={message} maxLength={info.messageMaxChars} onChange={(e) => setMessage(e.target.value)} placeholder={`Deixe um recado para ${r.displayName}…`} />
          </Field>

          {hasMessage && !!voices.data?.length && (
            <>
              <VoicePicker voices={voices.data} amount={value} selected={voice} replaced={replaced} onSelect={setVoiceId} />
              {cutVoice && (
                <p className="text-xs text-amber-200">
                  Abaixo de {formatBRL(info.voiceFullLengthMinAmount)}, a voz lê só os primeiros {info.voiceReducedMaxChars} caracteres. O texto aparece inteiro na tela.
                </p>
              )}
            </>
          )}

          <Field label="E-mail para o recibo (opcional)" htmlFor="receipt" error={fields.receiptEmail} hint="Usado só para enviar o recibo.">
            <Input id="receipt" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" />
          </Field>

          <div className="space-y-3 rounded-2xl border border-white/8 bg-ink-950/70 p-4 text-sm">
            <Checkbox checked={payFee} onChange={(e) => setPayFee(e.target.checked)} label={`Quero pagar a taxa para ${r.displayName} receber o valor integral`} />
            <div className={cn("space-y-2 transition-opacity", quote.stale && "opacity-60")} aria-live="polite">
              <Line label="Taxa da plataforma" value={q ? formatBRL(q.fee) : "—"} />
              <Line label={`${r.displayName} recebe`} value={q ? formatBRL(q.net) : "—"} />
              <div className="flex items-baseline justify-between">
                <span className="font-semibold text-white">Total a pagar</span>
                <span className="font-display text-xl font-extrabold text-brand-300">{q ? formatBRL(q.total) : "—"}</span>
              </div>
            </div>
            {quote.isError && !outOfRange && <p className="text-xs text-red-300">Não foi possível calcular a taxa agora.</p>}
          </div>

          <div>
            <Checkbox
              checked={terms}
              onChange={(e) => {
                setTerms(e.target.checked);
                setTermsError(false);
              }}
              label="Li e aceito os termos de uso e a política de privacidade."
            />
            {(termsError || fields.acceptTerms) && (
              <p role="alert" className="mt-1.5 text-xs text-red-300">
                {fields.acceptTerms ?? "É preciso aceitar os termos para doar."}
              </p>
            )}
          </div>

          <FormError>{general}</FormError>
          <Button type="submit" size="lg" className="w-full" loading={create.isPending} disabled={!!outOfRange}>
            <QrCode className="size-5" /> Gerar Pix
          </Button>
        </form>
      </motion.section>

      <motion.aside initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="min-w-0 lg:sticky lg:top-14">
        <p className="mb-3 text-xs font-bold tracking-[0.2em] text-ink-400 uppercase">Prévia do alerta na live</p>
        <div className="relative grid aspect-video place-items-center overflow-hidden rounded-3xl border border-white/10 bg-ink-950 p-5">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(20,217,187,0.15),transparent_50%),radial-gradient(circle_at_80%_90%,rgba(168,85,247,0.2),transparent_50%)]" />
          <AnimatePresence mode="popLayout">
            <motion.div
              key={`${total}-${shownName}`}
              initial={{ opacity: 0, scale: 0.9, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: "spring", bounce: 0.4 }}
              className="relative w-full max-w-xs"
            >
              <AlertCard name={shownName} amount={total} message={message || "Sua mensagem aparece aqui ✨"} />
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-white/8 bg-ink-900/70 p-4 text-sm text-ink-400">
          <Heart className="size-4 shrink-0 text-brand-300" />
          Seus dados de pagamento não são compartilhados com o criador.
        </div>
      </motion.aside>
    </div>
  );
}

function errorText(e: Error) {
  if (!isApiError(e)) return "Não foi possível falar com o servidor. Tente de novo.";
  if (e.code === "voice-amount-too-low" && e.problem.minAmount) return `${e.message} Esta voz vale a partir de ${formatBRL(e.problem.minAmount)}.`;
  return e.message;
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-ink-400">
      <span>{label}</span>
      <span className="font-semibold text-white">{value}</span>
    </div>
  );
}
