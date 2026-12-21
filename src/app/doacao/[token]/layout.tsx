import type { Metadata } from "next";
import type { ReactNode } from "react";

// The token in the URL is the only key to the donation: keep it out of search engines and referrers.
export const metadata: Metadata = { title: "Sua doação", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function DonationLayout({ children }: { children: ReactNode }) {
  return children;
}
