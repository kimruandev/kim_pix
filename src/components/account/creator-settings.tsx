"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MailCheck, ShieldBan } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Skeleton } from "@/components/ui/card";
import { Checkbox, Field, FormError, Textarea } from "@/components/ui/form";
import { errorText } from "@/lib/api/client";
import { recipients, settings } from "@/lib/api/endpoints";
import { qk, useBlockedTerms } from "@/lib/api/queries";
import type { RecipientResponse } from "@/lib/api/types";

export function NotifySettings({ r }: { r: RecipientResponse }) {
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (notifyOnDonation: boolean) => recipients.update({ notifyOnDonation }),
    onSuccess: (data) => qc.setQueryData(qk.recipient, data),
    onError: (e) => toast.error(e.message),
  });
  return (
    <Card>
      <CardHeader icon={<MailCheck className="size-5" />} title="Avisos" />
      <Checkbox
        label="Receber um e-mail a cada doação"
        checked={save.isPending ? save.variables : r.notifyOnDonation}
        disabled={save.isPending}
        onChange={(e) => save.mutate(e.target.checked)}
      />
    </Card>
  );
}

/** Limits from the contract (BlockedTerms). */
const MAX_TERMS = 500;
const MIN_CHARS = 2;
const MAX_CHARS = 50;

export function BlockedTermsSettings() {
  const { data, error } = useBlockedTerms();
  return (
    <Card>
      <CardHeader
        icon={<ShieldBan className="size-5" />}
        title="Palavras bloqueadas"
        description="Elas não aparecem no nome nem na mensagem de quem doa, além do filtro da plataforma."
      />
      {data ? <TermsForm key={data.terms.join("\n")} terms={data.terms} /> : error ? <FormError>{error.message}</FormError> : <Skeleton className="h-28" />}
    </Card>
  );
}

function TermsForm({ terms: saved }: { terms: string[] }) {
  const qc = useQueryClient();
  const [text, setText] = useState(saved.join("\n"));
  const terms = text.split("\n").map((t) => t.trim()).filter(Boolean);
  const bad = terms.find((t) => t.length < MIN_CHARS || t.length > MAX_CHARS);
  const problem = bad
    ? `"${bad.slice(0, 60)}": use de ${MIN_CHARS} a ${MAX_CHARS} caracteres.`
    : terms.length > MAX_TERMS
      ? `No máximo ${MAX_TERMS} palavras.`
      : undefined;

  const save = useMutation({
    mutationFn: () => settings.saveBlockedTerms(terms),
    // The backend normalizes the list (repeated terms, for example): show what it saved.
    onSuccess: (data) => {
      qc.setQueryData(qk.blockedTerms, data);
      setText(data.terms.join("\n"));
      toast.success("Palavras bloqueadas salvas.");
    },
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!problem) save.mutate();
      }}
    >
      <Field label="Uma por linha" htmlFor="blocked-terms" error={problem} hint={`${terms.length}/${MAX_TERMS}`}>
        <Textarea id="blocked-terms" value={text} onChange={(e) => setText(e.target.value)} aria-invalid={!!problem} />
      </Field>
      <FormError>{save.error && errorText(save.error)}</FormError>
      <Button type="submit" disabled={!!problem || terms.join("\n") === saved.join("\n")} loading={save.isPending}>
        Salvar palavras
      </Button>
    </form>
  );
}
