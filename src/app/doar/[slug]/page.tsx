"use client";

import { useQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { AdminRemoveAvatar } from "@/components/account/admin-remove-avatar";
import { Logo } from "@/components/brand/logo";
import { CreatorAvatar } from "@/components/donation/creator-avatar";
import { DonationForm } from "@/components/donation/donation-form";
import { DonationGoal } from "@/components/engagement/goal-bar";
import { SocialLinks } from "@/components/social";
import { LinkButton } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/card";
import { isApiError } from "@/lib/api/client";
import { publicApi } from "@/lib/api/endpoints";
import { qk, useMe, usePageAddress, usePlatformInfo } from "@/lib/api/queries";
import { useT } from "@/lib/texts/provider";

export default function DonatePage() {
  const t = useT();
  const pageAddress = usePageAddress();
  const { slug } = useParams<{ slug: string }>();
  const recipient = useQuery({
    queryKey: qk.publicRecipient(slug),
    queryFn: () => publicApi.recipient(slug),
    retry: (n, e) => !(isApiError(e) && e.status === 404) && n < 2,
  });
  const platform = usePlatformInfo();
  const visitor = useMe().data === null; // undefined while the session is being checked
  const info = platform.data;

  // Old slug: the API answers with the canonical one, so update the address bar without reloading.
  useEffect(() => {
    const canonical = recipient.data?.slug;
    if (canonical && canonical !== slug) window.history.replaceState(null, "", `/doar/${canonical}`);
  }, [recipient.data?.slug, slug]);

  const r = recipient.data;

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-gradient-to-b from-brand-500/20 via-volt-600/10 to-transparent" />
      <div className="pointer-events-none bg-grid absolute inset-x-0 top-0 h-[420px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />

      <header className="relative mx-auto flex h-18 max-w-6xl items-center justify-between px-5">
        <Logo />
        {visitor && (
          <LinkButton href="/cadastro" variant="outline" size="sm">
            {t("doar.slug.crie-sua-pagina")}
          </LinkButton>
        )}
      </header>

      <main className="relative mx-auto max-w-6xl px-5 pt-6 pb-20">
        {recipient.isLoading || platform.isLoading ? (
          <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
            <Skeleton className="h-[560px] rounded-3xl" />
            <Skeleton className="h-[360px] rounded-3xl" />
          </div>
        ) : recipient.isError || platform.isError ? (
          <NotFound notFound={isApiError(recipient.error) && recipient.error.status === 404} />
        ) : r && info ? (
          <DonationForm
            key={r.slug}
            recipient={r}
            info={info}
            header={
              <>
              <div className="flex items-center gap-4">
                <CreatorAvatar name={r.displayName} url={r.avatarUrl} />
                <div className="min-w-0">
                  <h1 className="flex items-center gap-2 truncate font-display text-3xl font-extrabold text-white">
                    {r.displayName}
                    {r.verified && <BadgeCheck className="size-6 shrink-0 text-brand-300" aria-label={t("doar.slug.verificado")} />}
                  </h1>
                  <p className="text-sm text-ink-400">{pageAddress(r.slug)}</p>
                </div>
              </div>
              <AdminRemoveAvatar recipient={r} />
              {r.bio && <p className="mt-5 leading-relaxed whitespace-pre-line text-ink-300">{r.bio}</p>}
              <div className="mt-5">
                <SocialLinks links={r.socialLinks} />
              </div>
              <DonationGoal slug={r.slug} className="mt-6" />
              </>
            }
          />
        ) : null}
      </main>
    </div>
  );
}

function NotFound({ notFound }: { notFound: boolean }) {
  const t = useT();
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="font-display text-8xl font-extrabold text-white/10">404</p>
      <h1 className="mt-4 font-display text-3xl font-bold text-white">{notFound ? t("doar.slug.pagina-nao-encontrada") : t("doar.slug.algo-deu-errado")}</h1>
      <p className="mt-3 text-ink-400">
        {notFound
          ? t("doar.slug.este-criador-nao-existe-ou-nao")
          : t("doar.slug.nao-foi-possivel-carregar-esta-pagina")}
      </p>
      <Link href="/" className="mt-8 inline-block text-brand-300 hover:underline">
        {t("doar.slug.voltar-para-o-inicio")}
      </Link>
    </div>
  );
}
