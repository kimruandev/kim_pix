"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Heart, QrCode, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { TermsLink } from "@/components/account/terms-link";
import { AttachmentPicker, type AttachmentKind } from "@/components/donation/attachment-picker";
import { AlertCard } from "@/components/donation/alert-card";
import { FitToScreen } from "@/components/overlay/fit-to-screen";
import { useRecorder, type Recording } from "@/components/donation/use-recorder";
import { resolveVoice, VoicePicker } from "@/components/donation/voice-picker";
import { DonorRanking } from "@/components/engagement/donor-ranking";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, FormError, Input, Textarea } from "@/components/ui/form";
import { MoneyInput } from "@/components/ui/money-input";
import { useRetryWait } from "@/components/ui/use-retry-wait";
import { errorText, isApiError } from "@/lib/api/client";
import { donations } from "@/lib/api/endpoints";
import { qk, useMe, usePublicVoices, useQuote, useTerms } from "@/lib/api/queries";
import type { PlatformInfoResponse, PublicRecipientResponse } from "@/lib/api/types";
import { formatBRL, maskMoney, toMoney, toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/texts/provider";

/** Fields that show their own server error; anything else goes to the general error box. */
const SHOWN_FIELDS = ["amount", "donorName", "message", "receiptEmail", "acceptTerms"];

export function DonationForm({ recipient: r, info, header }: { recipient: PublicRecipientResponse; info: PlatformInfoResponse; header: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const { data: me } = useMe(); // undefined while the session is being checked
  const [amount, setAmount] = useState(() => maskMoney(r.defaultAmount));
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [payFee, setPayFee] = useState(false);
  const [voiceId, setVoiceId] = useState<string | null>(null);
  const [kind, setKind] = useState<AttachmentKind>("none");
  const [link, setLink] = useState("");
  const recorder = useRecorder();
  const [terms, setTerms] = useState(false);

  const value = toNumber(amount);
  const money = toMoney(value);
  const min = toNumber(r.minDonationAmount);
  const belowMin = value < min ? t("components.donation.donation-form.o-valor-minimo-e", { min: formatBRL(min) }) : null;

  const quote = useQuote({ slug: r.slug, amount: money, donorPaysFee: payFee, enabled: !belowMin });
  const voices = usePublicVoices(r.slug, money, !belowMin);
  const donorTerms = useTerms("donor");
  const privacy = useTerms("privacy");
  const documents = donorTerms.data && privacy.data;
  const hasMessage = message.trim().length > 0;
  const { voice, replaced } = resolveVoice(voices.data ?? [], voiceId);

  // Chosen but no longer allowed by the amount: it stays on screen and is not sent.
  const attachments = quote.data?.attachments;
  const withAudio = kind === "audio" && !!attachments?.audio.available;
  /** The backend says whether a message, and the voice that reads it, can go with the audio. What was typed comes back if the donor changes their mind. */
  const audioOnly = withAudio && !attachments.audio.messageAllowed;
  const videoUrl = kind === "youtube" && attachments?.youtube.available ? link.trim() : "";
  const recording = withAudio ? recorder.recording : null;
  const upload = useMutation({ mutationFn: (rec: Recording) => donations.uploadAudio(r.slug, rec.blob) });
  const sent = recorder.recording && upload.variables === recorder.recording ? upload.data : undefined;

  const create = useMutation({
    mutationFn: async () => {
      if (!recording) return send();
      const uploadAndSend = async () => send((await upload.mutateAsync(recording)).uploadToken);
      // After a refusal for another reason, the token can still be used. Whether it expired is the backend's call.
      if (!sent) return uploadAndSend();
      try {
        return await send(sent.uploadToken);
      } catch (e) {
        if (isApiError(e, "audio-upload-expired")) return uploadAndSend();
        throw e;
      }
    },
    onSuccess: (d) => {
      qc.setQueryData(qk.donation(d.token), d);
      router.push(`/doacao/${encodeURIComponent(d.token)}`);
    },
    onError: (e) => {
      if (isApiError(e, "voice-unavailable") || isApiError(e, "voice-amount-too-low")) {
        qc.invalidateQueries({ queryKey: qk.voices(r.slug) });
      }
      // The rule changed while the page was open: the new quote hides the message.
      if (isApiError(e, "audio-message-conflict")) qc.invalidateQueries({ queryKey: ["quote"] });
      // The text changed while the page was open: load the new one and ask again.
      if (isApiError(e, "terms-outdated")) {
        qc.invalidateQueries({ queryKey: ["terms"] });
        setTerms(false);
      }
    },
  });

  const wait = useRetryWait(create.error);

  function send(audioUploadToken?: string) {
    return donations.create({
      slug: r.slug,
      amount: money,
      donorPaysFee: payFee,
      donorName: name.trim() || null,
      message: hasMessage && !audioOnly ? message.trim() : null,
      voiceId: !audioOnly && voice?.id === voiceId ? voiceId : null, // without a choice, the backend picks the default; without a message, it ignores this
      youtubeUrl: videoUrl || undefined,
      audioUploadToken,
      receiptEmail: email.trim() || null,
      acceptTerms: true,
      acceptedTermsVersion: donorTerms.data!.version,
      acceptedPrivacyVersion: privacy.data!.version,
    });
  }

  /** Whether there is something to send. An audio chosen but not recorded would become a donation without the message left behind. */
  const ready = terms && !!documents && !belowMin && recorder.left === null && (kind === "none" || !!attachments) && (!withAudio || !!recording);

  const termsFailure = donorTerms.error ?? privacy.error;
  const fields = isApiError(create.error) ? create.error.fieldErrors : {};
  const general = create.error && !(SHOWN_FIELDS.some((f) => fields[f] && !(f === "message" && audioOnly)) || (videoUrl && fields.youtubeUrl)) ? errorText(create.error) : null;

  const q = belowMin ? undefined : quote.data;
  const total = q?.total ?? money;
  const cutAt = q?.voiceMaxChars ?? null;
  const cutVoice = cutAt !== null && message.trim().length > cutAt;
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
            if (ready) create.mutate();
          }}
        >
          <Field label={t("components.donation.donation-form.valor")} htmlFor="amount" error={(amount && belowMin) || fields.amount} hint={t("components.donation.donation-form.minimo-maximo", { min: formatBRL(min) })}>
            {r.suggestedAmounts.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {r.suggestedAmounts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={value === toNumber(p)}
                    onClick={() => setAmount(maskMoney(p))}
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
            <MoneyInput id="amount" value={amount} onChange={setAmount} className="h-14 pl-12 font-display text-2xl font-bold" aria-invalid={!!(amount && belowMin)} />
          </Field>

          <Field label={t("components.donation.donation-form.seu-nome")} htmlFor="donor" error={fields.donorName} hint={t("components.donation.donation-form.deixe-em-branco-para-aparecer-como", { anonymousDonorName: info.anonymousDonorName })}>
            <div className="relative">
              <UserRound className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-400" />
              <Input id="donor" value={name} onChange={(e) => setName(e.target.value)} maxLength={info.donorNameMaxChars} className="pl-11" placeholder={info.anonymousDonorName} />
            </div>
            {me && (
              <Checkbox className="mt-2.5" checked={name === me.displayName} onChange={(e) => setName(e.target.checked ? me.displayName : "")} label={t("components.donation.donation-form.usar-nome-da-minha-conta")} />
            )}
          </Field>

          {attachments && (
            <AttachmentPicker
              options={attachments}
              kind={kind}
              onKind={setKind}
              displayName={r.displayName}
              link={link}
              onLink={(v) => {
                setLink(v);
                if (fields.youtubeUrl) create.reset();
              }}
              linkError={fields.youtubeUrl}
              recorder={recorder}
              sending={upload.isPending}
              sentSeconds={sent?.durationSeconds}
            />
          )}

          {!audioOnly && (
            <Field label={t("components.donation.donation-form.mensagem-opcional")} htmlFor="msg" error={fields.message} hint={`${message.length}/${info.messageMaxChars}`}>
              <Textarea id="msg" value={message} maxLength={info.messageMaxChars} onChange={(e) => setMessage(e.target.value)} placeholder={t("components.donation.donation-form.deixe-um-recado-para", { displayName: r.displayName })} />
            </Field>
          )}

          {!audioOnly && !!voices.data?.length && (
            <>
              <VoicePicker voices={voices.data} selected={voice} replaced={replaced} onSelect={setVoiceId} />
              {!hasMessage && <p className="text-xs text-ink-400">{t("components.donation.voice-picker.a-voz-so-le-com-mensagem")}</p>}
              {cutVoice && (
                <p className="text-xs text-amber-200">
                  {t("components.donation.donation-form.abaixo-de-a-voz-le-so", { voiceFullLengthMinAmount: formatBRL(info.voiceFullLengthMinAmount), voiceReducedMaxChars: cutAt })}
                </p>
              )}
            </>
          )}

          <Field label={t("components.donation.donation-form.e-mail-para-o-recibo-opcional")} htmlFor="receipt" error={fields.receiptEmail} hint={t("components.donation.donation-form.usado-so-para-enviar-o-recibo")}>
            <Input id="receipt" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("components.donation.donation-form.voce-exemplo-com")} />
            {me && (
              <Checkbox className="mt-2.5" checked={email === me.email} onChange={(e) => setEmail(e.target.checked ? me.email : "")} label={t("components.donation.donation-form.usar-e-mail-da-minha-conta")} />
            )}
          </Field>

          <div className="space-y-3 rounded-2xl border border-white/8 bg-ink-950/70 p-4 text-sm">
            <Checkbox checked={payFee} onChange={(e) => setPayFee(e.target.checked)} label={t("components.donation.donation-form.quero-pagar-a-taxa-para-receber", { displayName: r.displayName })} />
            <div className={cn("space-y-2 transition-opacity", quote.stale && "opacity-60")} aria-live="polite">
              <Line label={t("components.donation.donation-form.taxa-da-plataforma")} value={q ? formatBRL(q.fee) : "—"} />
              <Line label={t("components.donation.donation-form.recebe", { displayName: r.displayName })} value={q ? formatBRL(q.net) : "—"} />
              <div className="flex items-baseline justify-between">
                <span className="font-semibold text-white">{t("components.donation.donation-form.total-a-pagar")}</span>
                <span className="font-display text-xl font-extrabold text-brand-300">{q ? formatBRL(q.total) : "—"}</span>
              </div>
            </div>
            {quote.isError && !belowMin && <p className="text-xs text-red-300">{t("components.donation.donation-form.nao-foi-possivel-calcular-a-taxa")}</p>}
          </div>

          <div>
            <Checkbox
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
              label={t("components.donation.donation-form.li-e-aceito-os-termos-de")}
            />
            <p className="mt-1.5 ml-7.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              <TermsLink document="donor" />
              <TermsLink document="privacy" />
            </p>
            {fields.acceptTerms && (
              <p role="alert" className="mt-1.5 text-xs text-red-300">
                {fields.acceptTerms}
              </p>
            )}
          </div>

          <FormError>{general ?? (termsFailure && errorText(termsFailure))}</FormError>
          <Button type="submit" size="lg" className="w-full" loading={create.isPending} wait={wait} disabled={!ready}>
            <QrCode className="size-5" />{" "}{t("components.donation.donation-form.gerar-pix")}
          </Button>
        </form>
      </motion.section>

      <motion.aside initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="min-w-0 lg:sticky lg:top-14">
        <p className="mb-3 text-xs font-bold tracking-[0.2em] text-ink-400 uppercase">{t("components.donation.donation-form.previa-do-alerta-na-live")}</p>
        <div data-screen className="relative grid aspect-video place-items-center overflow-hidden rounded-3xl border border-white/10 bg-ink-950 p-5">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(20,217,187,0.15),transparent_50%),radial-gradient(circle_at_80%_90%,rgba(168,85,247,0.2),transparent_50%)]" />
          <AnimatePresence mode="popLayout">
            <motion.div
              key={`${total}-${shownName}`}
              initial={{ opacity: 0, scale: 0.9, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: "spring", bounce: 0.4 }}
              className="relative w-full"
            >
              <FitToScreen className="text-base sm:text-xl">
                <AlertCard preview appearance={r.alertAppearance} name={shownName} amount={total} message={audioOnly ? null : message || t("components.donation.donation-form.mensagem-de-exemplo")} />
              </FitToScreen>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-white/8 bg-ink-900/70 p-4 text-sm text-ink-400">
          <Heart className="size-4 shrink-0 text-brand-300" />
          {t("components.donation.donation-form.seus-dados-de-pagamento-nao-sao")}
        </div>
        <DonorRanking slug={r.slug} me={me} anonymous={!name.trim()} />
      </motion.aside>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-ink-400">
      <span>{label}</span>
      <span className="font-semibold text-white">{value}</span>
    </div>
  );
}
