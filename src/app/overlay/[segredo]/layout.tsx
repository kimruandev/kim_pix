import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getT } from "@/lib/texts/server";

// The secret in the URL gives access to the creator's alerts: keep it out of search engines and referrers.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("overlay.segredo.layout.overlay"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** Page used as a browser source in OBS: nothing but the alert, over a transparent background. */
export default function OverlayLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <style>{"html,body{background:transparent!important;color-scheme:normal!important;overflow:hidden!important}"}</style>
      {children}
    </>
  );
}
