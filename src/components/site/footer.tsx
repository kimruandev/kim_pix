"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { useT } from "@/lib/texts/provider";

export function SiteFooter() {
  const t = useT();
  const cols = [
    {
      title: t("components.site.footer.produto"),
      links: [
        { href: "/#como-funciona", label: t("components.site.footer.como-funciona") },
        { href: "/#recursos", label: t("components.site.footer.recursos") },
        { href: "/#taxas", label: t("components.site.footer.taxas") },
      ],
    },
    {
      title: t("components.site.footer.conta"),
      links: [
        { href: "/cadastro", label: t("components.site.footer.criar-conta") },
        { href: "/entrar", label: t("components.site.footer.entrar") },
        { href: "/esqueci-senha", label: t("components.site.footer.esqueci-minha-senha") },
      ],
    },
    {
      title: t("components.site.footer.ajuda"),
      links: [{ href: "/#faq", label: t("components.site.footer.perguntas-frequentes") }],
    },
  ];
  return (
    <footer className="border-t border-white/6 bg-ink-950">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-400">
            {t("components.site.footer.a-forma-mais-simples-de-transformar")}
          </p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h3 className="text-sm font-semibold text-white">{c.title}</h3>
            <ul className="mt-4 space-y-2.5">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-ink-400 hover:text-brand-300">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/6 py-6 text-center text-xs text-ink-400">
        {t("components.site.footer.kimpix-todos-os-direitos-reservados", { year: new Date().getFullYear() })}
      </div>
    </footer>
  );
}
