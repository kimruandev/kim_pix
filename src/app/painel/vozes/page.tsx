"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageTitle } from "@/components/dashboard/page-title";
import { RequireRecipient } from "@/components/dashboard/require-recipient";
import { Button } from "@/components/ui/button";
import { Badge, Card, Skeleton } from "@/components/ui/card";
import { Checkbox, FormError } from "@/components/ui/form";
import { fromAmount } from "@/components/voices/labels";
import { SampleButton } from "@/components/voices/sample-button";
import { settings } from "@/lib/api/endpoints";
import { qk, useRecipientVoices } from "@/lib/api/queries";
import type { RecipientVoice } from "@/lib/api/types";
import { errorText } from "@/lib/api/client";
import { useT } from "@/lib/texts/provider";

export default function VoicesPage() {
  const t = useT();
  const { data, error } = useRecipientVoices();
  return (
    <RequireRecipient>
      <PageTitle title={t("painel.vozes.vozes")}>
        {t("painel.vozes.escolha-as-vozes-que-seu-publico")}
      </PageTitle>
      {data ? (
        <VoicesForm key={data.map((v) => `${v.id}${v.enabled}`).join()} voices={data} />
      ) : error ? (
        <FormError>{errorText(error)}</FormError>
      ) : (
        <Skeleton className="h-96 rounded-2xl" />
      )}
    </RequireRecipient>
  );
}

function VoicesForm({ voices }: { voices: RecipientVoice[] }) {
  const t = useT();
  const qc = useQueryClient();
  const [enabled, setEnabled] = useState(() => new Set(voices.filter((v) => v.enabled).map((v) => v.id)));
  const changed = voices.some((v) => v.enabled !== enabled.has(v.id));

  const save = useMutation({
    mutationFn: () => settings.saveVoices(voices.filter((v) => enabled.has(v.id)).map((v) => v.id)),
    onSuccess: (data) => {
      qc.setQueryData(qk.recipientVoices, data);
      toast.success(t("painel.vozes.vozes-salvas"));
    },
  });

  function toggle(id: string) {
    const next = new Set(enabled);
    if (!next.delete(id)) next.add(id);
    setEnabled(next);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Card>
        <ul className="divide-y divide-white/6">
          {voices.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
              <Checkbox
                checked={enabled.has(v.id)}
                onChange={() => toggle(v.id)}
                label={
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <strong className="font-semibold text-white">{v.name}</strong>
                    {v.category === "CHARACTER" && (
                      <Badge tone="volt">
                        <Sparkles className="size-3" />{" "}{t("enum.VoiceCategory.CHARACTER")}
                      </Badge>
                    )}
                    <span className="text-xs text-ink-400">
                      {t.code("VoiceGender", v.gender)} · {t.code("VoiceTier", v.tier)} · {fromAmount(t, v.minAmount)}
                    </span>
                  </span>
                }
              />
              <SampleButton url={v.sampleUrl} name={v.name} />
            </li>
          ))}
        </ul>
      </Card>
      <div className="mt-6 space-y-4">
        <FormError>{save.error && errorText(save.error)}</FormError>
        <Button type="submit" disabled={!changed} loading={save.isPending}>
          {t("painel.vozes.salvar-vozes")}
        </Button>
      </div>
    </form>
  );
}
