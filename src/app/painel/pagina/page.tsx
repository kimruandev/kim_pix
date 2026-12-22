"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link2, Plus, Store, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BlockedTermsSettings, NotifySettings } from "@/components/account/creator-settings";
import { CopyLink } from "@/components/dashboard/copy-link";
import { PageTitle } from "@/components/dashboard/page-title";
import { SlugStatus } from "@/components/dashboard/slug-status";
import { useSlugCheck } from "@/components/dashboard/use-slug-check";
import { networks } from "@/components/social";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Skeleton } from "@/components/ui/card";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/form";
import { errorText, isApiError } from "@/lib/api/client";
import { recipients } from "@/lib/api/endpoints";
import { qk, usePlatformInfo, useRecipientMe } from "@/lib/api/queries";
import type { RecipientResponse, SocialLinkRequest, SocialNetwork } from "@/lib/api/types";
import { formatBRL, formatDateTime, toMoney, toNumber } from "@/lib/format";

export default function PageSettings() {
  const router = useRouter();
  const recipient = useRecipientMe();

  useEffect(() => {
    if (recipient.isSuccess && !recipient.data) router.replace("/painel/ativar");
  }, [recipient.isSuccess, recipient.data, router]);

  if (!recipient.data) return <Skeleton className="h-96 rounded-2xl" />;
  const r = recipient.data;

  return (
    <>
      <PageTitle title="Minha página">Personalize o que seu público vê em kimpix/doar/{r.slug}.</PageTitle>
      <div className="space-y-6">
        <Card>
          <CardHeader icon={<Store className="size-5" />} title="Link da página" description={`Documento ${r.documentMasked} · ${r.personType === "PF" ? "Pessoa física" : "Pessoa jurídica"}`} />
          <CopyLink url={r.pageUrl} href={`/doar/${r.slug}`} />
        </Card>
        <ProfileForm key={r.id + r.bio + r.minDonationAmount + r.socialLinks.length} r={r} />
        <BlockedTermsSettings />
        <NotifySettings r={r} />
        <SlugForm r={r} />
      </div>
    </>
  );
}

/* ------------------------------------------------------------ profile */

function ProfileForm({ r }: { r: RecipientResponse }) {
  const qc = useQueryClient();
  const { data: info } = usePlatformInfo();
  const [bio, setBio] = useState(r.bio ?? "");
  const [minAmount, setMinAmount] = useState(toNumber(r.minDonationAmount).toFixed(2).replace(".", ","));
  const [links, setLinks] = useState<SocialLinkRequest[]>(r.socialLinks.map(({ network, handle }) => ({ network, handle })));

  const save = useMutation({
    mutationFn: () =>
      recipients.update({
        bio,
        minDonationAmount: toMoney(toNumber(minAmount)),
        socialLinks: links.filter((l) => l.handle.trim()).map((l) => ({ ...l, handle: l.handle.trim().replace(/^@/, "") })),
      }),
    onSuccess: (data) => {
      qc.setQueryData(qk.recipient, data);
      toast.success("Página atualizada.");
    },
  });

  const used = new Set(links.map((l) => l.network));
  const free = (Object.keys(networks) as SocialNetwork[]).filter((n) => !used.has(n));

  return (
    <Card>
      <CardHeader title="Perfil" description="O nome exibido é o nome da sua conta (em Conta e segurança)." />
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <FormError>{save.error?.message}</FormError>
        <Field label="Bio" htmlFor="bio" hint={`${bio.length}/300`}>
          <Textarea id="bio" value={bio} maxLength={300} onChange={(e) => setBio(e.target.value)} placeholder="Lives de música toda sexta às 20h." />
        </Field>

        <Field
          label="Valor mínimo de doação"
          htmlFor="min"
          hint={info ? `Entre ${formatBRL(info.donationMinAmountFloor)} e ${formatBRL(info.donationMaxAmount)}` : undefined}
          error={isApiError(save.error) ? save.error.fieldErrors.minDonationAmount : undefined}
        >
          <div className="relative max-w-xs">
            <span className="absolute top-1/2 left-4 -translate-y-1/2 text-sm text-ink-400">R$</span>
            <Input id="min" inputMode="decimal" className="pl-11" value={minAmount} onChange={(e) => setMinAmount(e.target.value.replace(/[^\d.,]/g, ""))} />
          </div>
        </Field>

        <div>
          <p className="mb-2 text-sm font-medium text-ink-300">Redes sociais</p>
          <div className="space-y-2">
            {links.map((l, i) => (
              <div key={l.network} className="flex gap-2">
                <Select
                  className="w-40 shrink-0"
                  value={l.network}
                  onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, network: e.target.value as SocialNetwork } : x)))}
                >
                  {[l.network, ...free].map((n) => (
                    <option key={n} value={n}>
                      {networks[n].label}
                    </option>
                  ))}
                </Select>
                <div className="relative flex-1">
                  <span className="absolute top-1/2 left-4 -translate-y-1/2 text-sm text-ink-400">@</span>
                  <Input
                    className="pl-9"
                    placeholder="seu_usuario"
                    value={l.handle}
                    onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, handle: e.target.value } : x)))}
                  />
                </div>
                <Button type="button" variant="ghost" className="px-3" onClick={() => setLinks(links.filter((_, j) => j !== i))} aria-label="Remover">
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>
          {free.length > 0 && (
            <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setLinks([...links, { network: free[0], handle: "" }])}>
              <Plus className="size-4" /> Adicionar rede
            </Button>
          )}
        </div>

        <div className="flex justify-end">
          <Button type="submit" loading={save.isPending}>
            Salvar alterações
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------ slug */

function SlugForm({ r }: { r: RecipientResponse }) {
  const qc = useQueryClient();
  const [slug, setSlug] = useState(r.slug);
  const changed = slug.trim().toLowerCase() !== r.slug;
  const check = useSlugCheck(slug, changed);
  const locked = !r.canChangeSlug;

  const change = useMutation({
    mutationFn: () => recipients.changeSlug({ slug: slug.trim().toLowerCase() }),
    onSuccess: (data) => {
      qc.setQueryData(qk.recipient, data);
      toast.success("Endereço alterado. O link antigo continua funcionando.");
    },
  });

  const err =
    change.error && isApiError(change.error) && change.error.code === "slug-change-too-soon"
      ? `Você poderá trocar de novo em ${formatDateTime(change.error.problem.availableAt)}.`
      : change.error && errorText(change.error);

  return (
    <Card>
      <CardHeader
        icon={<Link2 className="size-5" />}
        title="Endereço da página"
        description="O endereço antigo continua levando para a sua página para sempre."
      />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          change.mutate();
        }}
      >
        <FormError>{err}</FormError>
        {locked && <p className="text-sm text-amber-300">Próxima troca liberada em {formatDateTime(r.slugChangeAvailableAt)}.</p>}
        <div>
          <div className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-ink-850 focus-within:border-brand-400/70">
            <span className="pl-4 text-sm text-ink-400">kimpix/doar/</span>
            <input
              className="h-11 flex-1 bg-transparent pr-4 text-sm text-white focus:outline-none disabled:opacity-60"
              value={slug}
              disabled={locked}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
            />
          </div>
          <SlugStatus data={check.data} checking={check.checking} show={changed && slug.length >= 3} />
        </div>
        <div className="flex justify-end">
          <Button type="submit" variant="secondary" loading={change.isPending} disabled={!changed || locked || check.data?.available === false}>
            Trocar endereço
          </Button>
        </div>
      </form>
    </Card>
  );
}
