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
import { fromAmount, genderLabels, tierLabels } from "@/components/voices/labels";
import { SampleButton } from "@/components/voices/sample-button";
import { settings } from "@/lib/api/endpoints";
import { qk, useRecipientVoices } from "@/lib/api/queries";
import type { RecipientVoice } from "@/lib/api/types";

export default function VoicesPage() {
  const { data, error } = useRecipientVoices();
  return (
    <RequireRecipient>
      <PageTitle title="Vozes">
        Escolha as vozes que seu público pode usar para ler as mensagens. Vozes novas do catálogo entram ligadas para você.
      </PageTitle>
      {data ? (
        <VoicesForm key={data.map((v) => `${v.id}${v.enabled}`).join()} voices={data} />
      ) : error ? (
        <FormError>{error.message}</FormError>
      ) : (
        <Skeleton className="h-96 rounded-2xl" />
      )}
    </RequireRecipient>
  );
}

function VoicesForm({ voices }: { voices: RecipientVoice[] }) {
  const qc = useQueryClient();
  const [enabled, setEnabled] = useState(() => new Set(voices.filter((v) => v.enabled).map((v) => v.id)));
  const changed = voices.some((v) => v.enabled !== enabled.has(v.id));

  const save = useMutation({
    mutationFn: () => settings.saveVoices(voices.filter((v) => enabled.has(v.id)).map((v) => v.id)),
    onSuccess: (data) => {
      qc.setQueryData(qk.recipientVoices, data);
      toast.success("Vozes salvas.");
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
                        <Sparkles className="size-3" /> personagem
                      </Badge>
                    )}
                    <span className="text-xs text-ink-400">
                      {genderLabels[v.gender]} · {tierLabels[v.tier]} · {fromAmount(v.minAmount)}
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
        {enabled.size === 0 && <p className="text-sm text-amber-200">Deixe pelo menos uma voz ligada. Para não ouvir voz na live, use “Silenciar voz” na fila de alertas.</p>}
        <FormError>{save.error?.message}</FormError>
        <Button type="submit" disabled={!changed || enabled.size === 0} loading={save.isPending}>
          Salvar vozes
        </Button>
      </div>
    </form>
  );
}
