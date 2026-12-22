import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getT } from "@/lib/texts/server";

// The token in the URL is the only key to the donation: keep it out of search engines and referrers.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("doacao.token.layout.sua-doacao"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default function DonationLayout({ children }: { children: ReactNode }) {
  return children;
}
