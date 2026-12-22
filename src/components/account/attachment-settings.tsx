"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Clapperboard, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Checkbox, Field, FormError, Input } from "@/components/ui/form";
import { errorText, isApiError } from "@/lib/api/client";
import { recipients } from "@/lib/api/endpoints";
import { qk, useRecipientRules } from "@/lib/api/queries";
import type { FormRules, RecipientResponse } from "@/lib/api/types";
import { formatBRL, toMoney, toNumber } from "@/lib/format";
import { useFormRules, useT } from "@/lib/texts/provider";

const typed = (money: string) => toNumber(money).toFixed(2).replace(".", ",");

/** What donors may send with the message. The backend says what the platform offers and the limits. */
export function AttachmentSettings({ r }: { r: RecipientResponse }) {
  const t = useT();
  const qc = useQueryClient();
  const rules = useFormRules();
  const offer = useRecipientRules().data?.attachments;
  const [youtube, setYoutube] = useState(r.youtubeEnabled);
  const [youtubeMin, setYoutubeMin] = useState(typed(r.youtubeMinAmount));
  const [audio, setAudio] = useState(r.audioMessageEnabled);
  const [audioMin, setAudioMin] = useState(typed(r.audioMessageMinAmount));
  const [approval, setApproval] = useState(r.audioMessageNeedsApproval);

  const save = useMutation({
    mutationFn: () =>
      recipients.update({
        ...(offer?.youtubeOffered && { youtubeEnabled: youtube, youtubeMinAmount: toMoney(toNumber(youtubeMin)) }),
        ...(offer?.audioMessageOffered && { audioMessageEnabled: audio, audioMessageMinAmount: toMoney(toNumber(audioMin)), audioMessageNeedsApproval: approval }),
      }),
    onSuccess: (data) => {
      qc.setQueryData(qk.recipient, data);
      toast.success(t("components.account.creator-attachments.configuracoes-salvas"));
    },
  });
  if (!offer?.youtubeOffered && !offer?.audioMessageOffered) return null;

  const fields = isApiError(save.error) ? save.error.fieldErrors : {};
  const shown = (youtube && fields.youtubeMinAmount) || (audio && fields.audioMessageMinAmount);

  return (
    <Card>
      <CardHeader icon={<Clapperboard className="size-5" />} title={t("components.account.creator-attachments.titulo")} description={t("components.account.creator-attachments.explicacao")} />
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        {offer.youtubeOffered && (
          <div className="space-y-3">
            <Checkbox checked={!!youtube} onChange={(e) => setYoutube(e.target.checked)} label={t("components.account.creator-attachments.aceitar-youtube")} />
            <div className="ml-7.5 space-y-3 text-xs text-ink-400">
              <p>{t("components.account.creator-attachments.youtube-explicacao", { maxSeconds: offer.youtubeMaxSeconds })}</p>
              <p>{t("components.account.creator-attachments.youtube-direitos-autorais")}</p>
              {youtube && (
                <MinAmount
                  id="youtube-min"
                  label={t("components.account.creator-attachments.youtube-valor-minimo")}
                  value={youtubeMin}
                  onChange={setYoutubeMin}
                  rule={rules.youtubeMinAmount}
                  error={fields.youtubeMinAmount}
                />
              )}
            </div>
          </div>
        )}
        {offer.audioMessageOffered && (
          <div className="space-y-3">
            <Checkbox checked={!!audio} onChange={(e) => setAudio(e.target.checked)} label={t("components.account.creator-attachments.aceitar-audio")} />
            <div className="ml-7.5 space-y-3 text-xs text-ink-400">
              <p>{t("components.account.creator-attachments.audio-explicacao", { maxSeconds: offer.audioMessageMaxSeconds })}</p>
              {audio && (
                <>
                  <MinAmount
                    id="audio-min"
                    label={t("components.account.creator-attachments.audio-valor-minimo")}
                    value={audioMin}
                    onChange={setAudioMin}
                    rule={rules.audioMessageMinAmount}
                    error={fields.audioMessageMinAmount}
                  />
                  <Checkbox checked={!!approval} onChange={(e) => setApproval(e.target.checked)} label={t("components.account.creator-attachments.aprovar-audio")} />
                  {approval ? (
                    <p>{t("components.account.creator-attachments.aprovar-audio-explicacao", { approvalMinutes: offer.audioMessageApprovalMinutes })}</p>
                  ) : (
                    <p role="alert" className="flex gap-2 rounded-xl border border-amber-400/25 bg-amber-400/8 px-4 py-3 text-sm text-amber-200">
                      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                      {t("components.account.creator-attachments.sem-aprovacao-aviso")}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        )}
        <FormError>{save.error && !shown && errorText(save.error)}</FormError>
        <Button type="submit" loading={save.isPending}>
          {t("components.account.creator-attachments.salvar")}
        </Button>
      </form>
    </Card>
  );
}

function MinAmount({
  id,
  label,
  value,
  onChange,
  rule,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  rule: FormRules["audioMessageMinAmount"];
  error?: string;
}) {
  const t = useT();
  return (
    <Field
      htmlFor={id}
      label={label}
      error={error}
      hint={rule && t("components.account.creator-attachments.valor-minimo-ajuda", { min: formatBRL(rule.min), max: formatBRL(rule.max) })}
    >
      <div className="relative max-w-xs">
        <span className="absolute top-1/2 left-4 -translate-y-1/2 text-sm text-ink-400">R$</span>
        <Input id={id} inputMode="decimal" className="pl-11" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))} />
      </div>
    </Field>
  );
}
