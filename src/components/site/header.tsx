"use client";

import { AnimatePresence, motion } from "motion/react";
import { LayoutDashboard, LogIn, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { LinkButton } from "@/components/ui/button";
import { useMe } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/#como-funciona", label: "Como funciona" },
  { href: "/#recursos", label: "Recursos" },
  { href: "/#taxas", label: "Taxas" },
  { href: "/#faq", label: "Dúvidas" },
];

export function SiteHeader() {
  const { data: me } = useMe();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-[var(--banner-h,0px)] z-40 transition-all duration-300",
        scrolled ? "border-b border-white/6 bg-ink-950/75 backdrop-blur-xl" : "bg-transparent",
      )}
    >
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-6 px-5">
        <div className="flex items-center gap-3">
          <button
            className="rounded-lg p-2 text-ink-300 hover:bg-white/5 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <Logo />
        </div>

        <nav className="hidden items-center gap-1 lg:flex">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-lg px-3.5 py-2 text-sm font-medium text-ink-300 hover:text-white">
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {me ? (
            <LinkButton href="/painel" size="sm">
              <LayoutDashboard className="size-4" /> Meu painel
            </LinkButton>
          ) : (
            <>
              <LinkButton href="/entrar" variant="outline" size="sm" className="hidden sm:inline-flex">
                Entrar <LogIn className="size-4" />
              </LinkButton>
              <LinkButton href="/cadastro" size="sm">
                Criar conta
              </LinkButton>
            </>
          )}
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-white/6 bg-ink-950/95 backdrop-blur-xl lg:hidden"
          >
            <div className="flex flex-col p-4">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-ink-100 hover:bg-white/5">
                  {n.label}
                </Link>
              ))}
              {!me && (
                <Link href="/entrar" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-brand-300 hover:bg-white/5">
                  Entrar
                </Link>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
