import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { getContent, getT } from "@/lib/texts/server";
import { copy } from "@/lib/texts/t";
import { Providers } from "./providers";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display-face", weight: ["600", "700", "800"] });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: { default: t("site.layout.kimpix-apoio-via-pix-para-criadores"), template: t("site.layout.s-kimpix", { pageTitle: "%s" }) },
    description: t("site.layout.receba-pix-do-seu-publico-com"),
  };
}

export const viewport: Viewport = { themeColor: "#07080d" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const content = await getContent();
  return (
    <html lang="pt-BR" data-scroll-behavior="smooth" className={`${geist.variable} ${geistMono.variable} ${display.variable}`}>
      <body className="min-h-dvh overflow-x-clip font-sans">
        {/* The browser already has the build's copy: send the texts only when they changed since. */}
        <Providers content={content.version === copy.version ? null : content}>{children}</Providers>
      </body>
    </html>
  );
}
