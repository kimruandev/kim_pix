"use client";

import { useQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { Logo } from "@/components/brand/logo";
import { DonationForm } from "@/components/donation/donation-form";
import { SocialLinks } from "@/components/social";
import { LinkButton } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/card";
import { isApiError } from "@/lib/api/client";
import { publicApi } from "@/lib/api/endpoints";
import { qk, usePlatformInfo } from "@/lib/api/queries";
import { initials } from "@/lib/format";

export default function DonatePage() {
  const { slug } = useParams<{ slug: string }>();
  const recipient = useQuery({
    queryKey: qk.publicRecipient(slug),
    queryFn: () => publicApi.recipient(slug),
    retry: (n, e) => !(isApiError(e) && e.status === 404) && n < 2,
  });
  const platform = usePlatformInfo();
  const info = platform.data;

  // Old slug: the API answers with the canonical one, so update the address bar without reloading.
  useEffect(() => {
    const canonical = recipient.data?.slug;
    if (canonical && canonical !== slug) window.history.replaceState(null, "", `/doar/${canonical}`);
  }, [recipient.data?.slug, slug]);

  const r = recipient.data;

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-[420px] bg-gradient-to-b from-brand-500/20 via-volt-600/10 to-transparent" />
      <div className="bg-grid absolute inset-x-0 top-0 h-[420px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />

      <header className="relative mx-auto flex h-18 max-w-6xl items-center justify-between px-5">
        <Logo />
        <LinkButton href="/cadastro" variant="outline" size="sm">
          Crie sua página
        </LinkButton>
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
                <div className="grid size-18 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-300 via-brand-500 to-volt-500 font-display text-3xl font-extrabold text-ink-950">
                  {initials(r.displayName)}
                </div>
                <div className="min-w-0">
                  <h1 className="flex items-center gap-2 truncate font-display text-3xl font-extrabold text-white">
                    {r.displayName}
                    {r.verified && <BadgeCheck className="size-6 shrink-0 text-brand-300" aria-label="Verificado" />}
                  </h1>
                  <p className="text-sm text-ink-400">kimpix/doar/{r.slug}</p>
                </div>
              </div>
              {r.bio && <p className="mt-5 leading-relaxed whitespace-pre-line text-ink-300">{r.bio}</p>}
              <div className="mt-5">
                <SocialLinks links={r.socialLinks} />
              </div>
              </>
            }
          />
        ) : null}
      </main>
    </div>
  );
}

function NotFound({ notFound }: { notFound: boolean }) {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="font-display text-8xl font-extrabold text-white/10">404</p>
      <h1 className="mt-4 font-display text-3xl font-bold text-white">{notFound ? "Página não encontrada" : "Algo deu errado"}</h1>
      <p className="mt-3 text-ink-400">
        {notFound
          ? "Este criador não existe ou não está recebendo doações no momento."
          : "Não foi possível carregar esta página. Tente novamente em instantes."}
      </p>
      <Link href="/" className="mt-8 inline-block text-brand-300 hover:underline">
        Voltar para o início
      </Link>
    </div>
  );
}
