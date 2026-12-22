"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MailCheck, ShieldBan } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Skeleton } from "@/components/ui/card";
import { Checkbox, Field, FormError, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { errorText } from "@/lib/api/client";
import { recipients, settings } from "@/lib/api/endpoints";
import { qk, useBlockedTerms } from "@/lib/api/queries";
import type { BlockedTermsResponse, RecipientResponse } from "@/lib/api/types";
import { useFormRules, useT } from "@/lib/texts/provider";

export function NotifySettings({ r }: { r: RecipientResponse }) {
  const t = useT();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (notifyOnDonation: boolean) => recipients.update({ notifyOnDonation }),
    onSuccess: (data) => qc.setQueryData(qk.recipient, data),
    onError: (e) => toast.error(errorText(e)),
  });
  return (
    <Card>
      <CardHeader icon={<MailCheck className="size-5" />} title={t("components.account.creator-settings.avisos")} />
      <Checkbox
        label={t("components.account.creator-settings.receber-um-e-mail-a-cada")}
        checked={save.isPending ? save.variables : r.notifyOnDonation}
        disabled={save.isPending}
        onChange={(e) => save.mutate(e.target.checked)}
      />
    </Card>
  );
}

export function BlockedTermsSettings() {
  const t = useT();
  const { data, error } = useBlockedTerms();
  return (
    <Card>
      <CardHeader
        icon={<ShieldBan className="size-5" />}
        title={t("components.account.creator-settings.palavras-bloqueadas")}
        description={t("components.account.creator-settings.elas-nao-aparecem-no-nome-nem")}
      />
      {data && <CommonTerms data={data} />}
      {data ? <TermsForm key={data.terms.join("\n")} terms={data.terms} /> : error ? <FormError>{errorText(error)}</FormError> : <Skeleton className="h-28" />}
    </Card>
  );
}

/** The platform's ready-made list. Saved at once, with the creator's own words as they are in the backend. */
function CommonTerms({ data }: { data: BlockedTermsResponse }) {
  const t = useT();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const save = useMutation({
    mutationFn: (commonTermsEnabled: boolean) => settings.saveBlockedTerms({ terms: data.terms, commonTermsEnabled }),
    onSuccess: (saved) => {
      qc.setQueryData(qk.blockedTerms, saved);
      toast.success(t("components.account.creator-settings.palavras-bloqueadas-salvas"));
    },
    onError: (e) => toast.error(errorText(e)),
  });
  return (
    <div className="mb-6">
      <Checkbox
        label={t("components.account.creator-settings.bloquear-tambem-palavras-comuns")}
        checked={save.isPending ? save.variables : data.commonTermsEnabled}
        disabled={save.isPending}
        onChange={(e) => save.mutate(e.target.checked)}
      />
      <p className="mt-1.5 ml-7.5 text-xs text-ink-400">
        {t("components.account.creator-settings.palavras-comuns-explicacao")}{" "}
        <button type="button" onClick={() => setOpen(true)} className="cursor-pointer font-semibold text-brand-300 hover:underline">
          {t("components.account.creator-settings.ver-as-palavras-comuns")}
        </button>
      </p>
      <Modal open={open} onClose={() => setOpen(false)} title={t("components.account.creator-settings.palavras-comuns-titulo")}>
        <p className="max-h-[60dvh] overflow-y-auto text-sm leading-relaxed text-ink-300">{data.commonTerms.join(", ")}</p>
      </Modal>
    </div>
  );
}

function TermsForm({ terms: saved }: { terms: string[] }) {
  const t = useT();
  const { blockedTerm, blockedTerms } = useFormRules();
  const { minLength: min = 0, maxLength: max = Infinity } = blockedTerm;
  const { maxItems = Infinity } = blockedTerms;
  const qc = useQueryClient();
  const [text, setText] = useState(saved.join("\n"));
  const terms = text.split("\n").map((x) => x.trim()).filter(Boolean);
  const bad = terms.find((x) => x.length < min || x.length > max);
  const problem = bad
    ? t("components.account.creator-settings.use-de-a-caracteres", { term: bad.slice(0, 60), min, max })
    : terms.length > maxItems
      ? t("components.account.creator-settings.no-maximo-palavras", { max: maxItems })
      : undefined;

  const save = useMutation({
    mutationFn: () => settings.saveBlockedTerms({ terms }),
    // The backend normalizes the list (repeated terms, for example): show what it saved.
    onSuccess: (data) => {
      qc.setQueryData(qk.blockedTerms, data);
      setText(data.terms.join("\n"));
      toast.success(t("components.account.creator-settings.palavras-bloqueadas-salvas"));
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
      <Field label={t("components.account.creator-settings.uma-por-linha")} htmlFor="blocked-terms" error={problem} hint={`${terms.length}/${maxItems}`}>
        <Textarea id="blocked-terms" value={text} onChange={(e) => setText(e.target.value)} aria-invalid={!!problem} />
      </Field>
      <FormError>{save.error && errorText(save.error)}</FormError>
      <Button type="submit" disabled={!!problem || terms.join("\n") === saved.join("\n")} loading={save.isPending}>
        {t("components.account.creator-settings.salvar-palavras")}
      </Button>
    </form>
  );
}
