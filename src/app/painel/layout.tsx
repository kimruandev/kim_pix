"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AudioLines, BadgeCheck, Banknote, BellRing, ChartColumn, History, Home, ListMusic, Loader2, LogOut, MailWarning, MonitorPlay, Receipt, Rocket, Scale, ShieldCheck, Store, Target, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { EMAIL_CONFIRMATION_HREF, useResendConfirmationEmail } from "@/components/account/email-verification";
import { VerificationReminder } from "@/components/account/verification-reminder";
import { Logo } from "@/components/brand/logo";
import { auth } from "@/lib/api/endpoints";
import { useMe, useRecipientMe } from "@/lib/api/queries";
import { initials } from "@/lib/format";
import { cn, loginHere } from "@/lib/utils";
import { useT } from "@/lib/texts/provider";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  const me = useMe();
  const recipient = useRecipientMe(!!me.data);

  const logout = useMutation({
    mutationFn: auth.logout,
    onSettled: () => {
      qc.clear();
      router.push("/");
    },
  });

  // No session (it expired, or the user signed out in another tab): sign in and come back. Signing out here goes to the home page.
  const signedOut = me.isSuccess && !me.data && logout.isIdle;
  useEffect(() => {
    if (signedOut) router.replace(loginHere());
  }, [signedOut, router]);

  const resend = useResendConfirmationEmail();

  if (!me.data) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Loader2 className="size-6 animate-spin text-brand-300" />
      </div>
    );
  }

  const isRecipient = !!recipient.data;
  const nav = [
    { href: "/painel", label: t("painel.layout.visao-geral"), icon: Home },
    isRecipient
      ? { href: "/painel/pagina", label: t("painel.layout.minha-pagina"), icon: Store }
      : { href: "/painel/ativar", label: t("painel.layout.receber-doacoes"), icon: Rocket },
    ...(isRecipient
      ? [
          { href: "/painel/alertas", label: t("painel.layout.fila-de-alertas"), icon: BellRing },
          { href: "/painel/overlay", label: t("painel.layout.overlay-da-live"), icon: MonitorPlay },
          { href: "/painel/metas", label: t("painel.metas.titulo"), icon: Target },
          { href: "/painel/relatorios", label: t("painel.relatorios.titulo"), icon: ChartColumn },
          { href: "/painel/historico", label: t("painel.historico.titulo"), icon: History },
          { href: "/painel/vozes", label: t("painel.layout.vozes"), icon: AudioLines },
          { href: "/painel/saldo", label: t("painel.layout.saldo"), icon: Wallet },
          { href: "/painel/saques", label: t("painel.layout.saques-e-chave-pix"), icon: Banknote },
          { href: "/painel/verificacao", label: t("painel.layout.verificar-identidade"), icon: BadgeCheck },
        ]
      : []),
    { href: "/painel/seguranca", label: t("painel.layout.conta-e-seguranca"), icon: ShieldCheck },
    ...(isRecipient ? [{ href: "/painel/regras", label: t("painel.layout.regras-e-duvidas"), icon: Receipt }] : []),
    ...(me.data.role === "ADMIN"
      ? [
          { href: "/painel/admin/financeiro", label: t("painel.layout.admin-livro-caixa"), icon: Scale },
          { href: "/painel/admin/vozes", label: t("painel.layout.admin-vozes"), icon: ListMusic },
        ]
      : []),
  ];

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="sticky top-[var(--banner-h,0px)] z-30 flex flex-col border-b border-white/6 bg-ink-900/90 backdrop-blur lg:h-[calc(100dvh-var(--banner-h,0px))] lg:border-r lg:border-b-0">
        <div className="flex h-18 items-center justify-between px-5">
          <Logo />
          <button
            onClick={() => logout.mutate()}
            className="rounded-lg p-2 text-ink-400 hover:bg-white/5 hover:text-white lg:hidden"
            aria-label={t("painel.layout.sair")}
          >
            <LogOut className="size-4" />
          </button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 [scrollbar-width:none] lg:[scrollbar-width:thin] lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-y-auto lg:pb-3">
          {nav.map((n) => {
            const active = n.href === "/painel" ? pathname === n.href : pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  "flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
                  active ? "bg-brand-400/10 text-brand-300" : "text-ink-300 hover:bg-white/5 hover:text-white",
                )}
              >
                <n.icon className="size-4.5" />
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden border-t border-white/6 p-4 lg:block">
          <div className="flex items-center gap-3">
            <div className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-volt-500 text-sm font-bold text-ink-950">
              {initials(me.data.displayName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{me.data.displayName}</p>
              <p className="truncate text-xs text-ink-400">{me.data.email}</p>
            </div>
            <button
              onClick={() => logout.mutate()}
              className="rounded-lg p-2 text-ink-400 hover:bg-white/5 hover:text-white"
              aria-label={t("painel.layout.sair")}
              title={t("painel.layout.sair")}
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {!me.data.emailVerified && (
          <div className="flex flex-wrap items-center gap-3 border-b border-amber-400/20 bg-amber-400/8 px-6 py-3 text-sm text-amber-200">
            <MailWarning className="size-4 shrink-0" />
            <span>
              {t.rich("painel.layout.confirme-seu-e-mail-para-ativar", { email: me.data.email, strong: (c) => <strong className="font-semibold">{c}</strong> })}
            </span>
            <span className="flex flex-wrap items-center gap-3">
              {pathname !== "/painel/seguranca" && (
                <Link href={EMAIL_CONFIRMATION_HREF} className="font-semibold underline-offset-4 hover:underline">
                  {t("painel.layout.confirmar-agora")}
                </Link>
              )}
              <button
                onClick={resend.resend}
                disabled={resend.pending || resend.secondsLeft > 0}
                className="font-semibold underline-offset-4 hover:underline disabled:opacity-60 disabled:hover:no-underline"
              >
                {resend.secondsLeft > 0 ? t("painel.layout.reenviar-em-s", { secondsLeft: resend.secondsLeft }) : t("painel.layout.reenviar-e-mail")}
              </button>
            </span>
          </div>
        )}
        {recipient.data && <VerificationReminder />}
        <main className="mx-auto max-w-5xl px-5 py-8 md:px-8 md:py-10">{children}</main>
      </div>
    </div>
  );
}
