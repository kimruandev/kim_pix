import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { Providers } from "./providers";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display-face", weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  title: { default: "KimPix · Apoio via Pix para criadores", template: "%s · KimPix" },
  description: "Receba Pix do seu público com alertas ao vivo na sua stream. Rápido, seguro e sem expor seus dados.",
};

export const viewport: Viewport = { themeColor: "#07080d" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" data-scroll-behavior="smooth" className={`${geist.variable} ${geistMono.variable} ${display.variable}`}>
      <body className="min-h-dvh overflow-x-clip font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
