"use client";

import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { LinkButton } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { usePlatformInfo } from "@/lib/api/queries";
import { errorText } from "@/lib/api/client";
import { useT } from "@/lib/texts/provider";

/** Test tools. They only exist while the backend runs with its simulators (testMode). */
export default function DevLayout({ children }: { children: ReactNode }) {
  const t = useT();
  const { data: info, error } = usePlatformInfo();
  return (
    <div className="mx-auto max-w-2xl px-5 pb-20">
      <header className="flex h-18 items-center">
        <Logo />
      </header>
      <main className="pt-4">
        {info?.testMode ? (
          children
        ) : info ? (
          <div className="py-16 text-center">
            <h1 className="font-display text-3xl font-extrabold text-white">{t("dev.layout.pagina-nao-encontrada")}</h1>
            <LinkButton href="/" variant="outline" className="mt-6">
              {t("dev.layout.voltar-ao-inicio")}
            </LinkButton>
          </div>
        ) : error ? (
          <FormError>{errorText(error)}</FormError>
        ) : (
          <Skeleton className="h-60 rounded-2xl" />
        )}
      </main>
    </div>
  );
}
