"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link2, Plus, Store, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AttachmentSettings } from "@/components/account/attachment-settings";
import { AvatarSettings } from "@/components/account/creator-avatar-settings";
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
import { qk, usePageAddress, usePlatformInfo, useRecipientMe } from "@/lib/api/queries";
import type { RecipientResponse, SocialLinkRequest, SocialNetwork } from "@/lib/api/types";
import { formatBRL, formatDateTime, toMoney, toNumber } from "@/lib/format";
import { useFormRules, useT } from "@/lib/texts/provider";

export default function PageSettings() {
  const t = useT();
  const pageAddress = usePageAddress();
  const router = useRouter();
  const recipient = useRecipientMe();

  useEffect(() => {
    if (recipient.isSuccess && !recipient.data) router.replace("/painel/ativar");
  }, [recipient.isSuccess, recipient.data, router]);

  if (!recipient.data) return <Skeleton className="h-96 rounded-2xl" />;
  const r = recipient.data;

  return (
    <>
      <PageTitle title={t("painel.pagina.minha-pagina")}>{t("painel.pagina.personalize-o-que-seu-publico-ve", { pageAddress: pageAddress(r.slug) })}</PageTitle>
      <div className="space-y-6">
        <Card>
          <CardHeader icon={<Store className="size-5" />} title={t("painel.pagina.link-da-pagina")} description={t("painel.pagina.documento", { documentMasked: r.documentMasked, personType: t.code("PersonType", r.personType) })} />
          <CopyLink url={r.pageUrl} href={`/doar/${r.slug}`} />
        </Card>
        <AvatarSettings r={r} />
        <ProfileForm key={r.id + r.bio + r.minDonationAmount + r.socialLinks.length} r={r} />
        <AttachmentSettings r={r} />
        <BlockedTermsSettings />
        <NotifySettings r={r} />
        <SlugForm r={r} />
      </div>
    </>
  );
}

/* ------------------------------------------------------------ profile */

function ProfileForm({ r }: { r: RecipientResponse }) {
  const t = useT();
  const rules = useFormRules();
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
        socialLinks: links.filter((l) => l.handle.trim()).map((l) => ({ ...l, handle: l.handle.trim() })),
      }),
    onSuccess: (data) => {
      qc.setQueryData(qk.recipient, data);
      toast.success(t("painel.pagina.pagina-atualizada"));
    },
  });

  const { minDonationAmount: minAmountError, socialLinks: linksError } = isApiError(save.error) ? save.error.fieldErrors : {};

  const used = new Set(links.map((l) => l.network));
  const free = (Object.keys(networks) as SocialNetwork[]).filter((n) => !used.has(n));

  return (
    <Card>
      <CardHeader title={t("painel.pagina.perfil")} description={t("painel.pagina.o-nome-exibido-e-o-nome")} />
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <FormError>{save.error && !minAmountError && !linksError && errorText(save.error)}</FormError>
        <Field label={t("painel.pagina.bio")} htmlFor="bio" hint={`${bio.length}/${rules.bio.maxLength}`}>
          <Textarea id="bio" value={bio} maxLength={rules.bio.maxLength} onChange={(e) => setBio(e.target.value)} placeholder={t("painel.pagina.lives-de-musica-toda-sexta-as")} />
        </Field>

        <Field
          label={t("painel.pagina.valor-minimo-de-doacao")}
          htmlFor="min"
          hint={info ? t("painel.pagina.entre-e", { donationMinAmountFloor: formatBRL(info.donationMinAmountFloor) }) : undefined}
          error={minAmountError}
        >
          <div className="relative max-w-xs">
            <span className="absolute top-1/2 left-4 -translate-y-1/2 text-sm text-ink-400">R$</span>
            <Input id="min" inputMode="decimal" className="pl-11" value={minAmount} onChange={(e) => setMinAmount(e.target.value.replace(/[^\d.,]/g, ""))} />
          </div>
        </Field>

        <div>
          <p className="mb-2 text-sm font-medium text-ink-300">{t("painel.pagina.redes-sociais")}</p>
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
                      {t.code("SocialNetwork", n)}
                    </option>
                  ))}
                </Select>
                <div className="relative flex-1">
                  <span className="absolute top-1/2 left-4 -translate-y-1/2 text-sm text-ink-400">@</span>
                  <Input
                    className="pl-9"
                    placeholder={t("painel.pagina.seu-usuario")}
                    value={l.handle}
                    onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, handle: e.target.value } : x)))}
                  />
                </div>
                <Button type="button" variant="ghost" className="px-3" onClick={() => setLinks(links.filter((_, j) => j !== i))} aria-label={t("painel.pagina.remover")}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>
          {linksError && (
            <p role="alert" className="mt-1.5 text-xs text-red-300">
              {linksError}
            </p>
          )}
          {free.length > 0 && links.length < (rules.socialLinks.maxItems ?? Infinity) && (
            <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setLinks([...links, { network: free[0], handle: "" }])}>
              <Plus className="size-4" />{" "}{t("painel.pagina.adicionar-rede")}
            </Button>
          )}
        </div>

        <div className="flex justify-end">
          <Button type="submit" loading={save.isPending}>
            {t("painel.pagina.salvar-alteracoes")}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------ slug */

function SlugForm({ r }: { r: RecipientResponse }) {
  const t = useT();
  const pageAddress = usePageAddress();
  const qc = useQueryClient();
  const [slug, setSlug] = useState(r.slug);
  const changed = slug.trim().toLowerCase() !== r.slug;
  const check = useSlugCheck(slug, changed);
  const locked = !r.canChangeSlug;

  const change = useMutation({
    mutationFn: () => recipients.changeSlug({ slug: slug.trim().toLowerCase() }),
    onSuccess: (data) => {
      qc.setQueryData(qk.recipient, data);
      toast.success(t("painel.pagina.endereco-alterado-o-link-antigo-continua"));
    },
  });

  const err = change.error && errorText(change.error);

  return (
    <Card>
      <CardHeader
        icon={<Link2 className="size-5" />}
        title={t("painel.pagina.endereco-da-pagina")}
        description={t("painel.pagina.o-endereco-antigo-continua-levando-para")}
      />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          change.mutate();
        }}
      >
        <FormError>{err}</FormError>
        {locked && <p className="text-sm text-amber-300">{t("painel.pagina.proxima-troca-liberada-em", { slugChangeAvailableAt: formatDateTime(r.slugChangeAvailableAt) })}</p>}
        <div>
          <div className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-ink-850 focus-within:border-brand-400/70">
            <span className="pl-4 text-sm text-ink-400">{pageAddress("")}</span>
            <input
              className="h-11 flex-1 bg-transparent pr-4 text-sm text-white focus:outline-none disabled:opacity-60"
              value={slug}
              disabled={locked}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
            />
          </div>
          <SlugStatus data={check.data} checking={check.checking} show={changed && check.ready} />
        </div>
        <div className="flex justify-end">
          <Button type="submit" variant="secondary" loading={change.isPending} disabled={!changed || locked || check.data?.available === false}>
            {t("painel.pagina.trocar-endereco")}
          </Button>
        </div>
      </form>
    </Card>
  );
}
