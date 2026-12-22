"use client";

import { LogoMark } from "@/components/brand/logo";
import { LinkButton } from "@/components/ui/button";
import { useT } from "@/lib/texts/provider";

export default function NotFound() {
  const t = useT();
  return (
    <div className="grid min-h-dvh place-items-center px-5 text-center">
      <div>
        <LogoMark className="mx-auto size-14" />
        <p className="mt-6 font-display text-8xl font-extrabold text-white/10">404</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-white">{t("not-found.pagina-nao-encontrada")}</h1>
        <p className="mt-3 text-ink-400">{t("not-found.o-endereco-que-voce-acessou-nao")}</p>
        <LinkButton href="/" className="mt-8">
          {t("not-found.voltar-para-o-inicio")}
        </LinkButton>
      </div>
    </div>
  );
}
