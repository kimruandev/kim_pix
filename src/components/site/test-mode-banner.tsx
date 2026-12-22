"use client";

import { FlaskConical } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePlatformInfo } from "@/lib/api/queries";
import { useT } from "@/lib/texts/provider";

/**
 * Strip shown on every page while the backend simulates Pix and identity checks (testMode).
 * It sets --banner-h, which the fixed header and the dashboard sidebar use to stay below it.
 * Never on the OBS overlay, whose page must stay empty and transparent.
 */
export function TestModeBanner() {
  const overlay = usePathname()?.startsWith("/overlay/");
  return overlay ? null : <Banner />;
}

function Banner() {
  const t = useT();
  const { data: info } = usePlatformInfo();
  if (!info?.testMode) return null;
  return (
    <>
      <style>{":root{--banner-h:2rem;scroll-padding-top:2rem}"}</style>
      <div
        role="note"
        className="sticky top-0 z-45 flex h-8 items-center justify-center gap-2 overflow-hidden border-b border-amber-400/25 bg-[#1d180c] px-4 text-xs whitespace-nowrap text-amber-200"
      >
        <FlaskConical className="size-3.5 shrink-0" />
        <span className="truncate">{t("components.site.test-mode-banner.ambiente-de-teste-pagamentos-e-verificacoes")}</span>
        <Link href="/dev/ferramentas" className="shrink-0 font-semibold underline-offset-4 hover:underline">
          {t("components.site.test-mode-banner.ferramentas")}
        </Link>
      </div>
    </>
  );
}
