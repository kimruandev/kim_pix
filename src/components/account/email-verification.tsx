"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MailCheck, MailWarning, RotateCw } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isApiError, type ApiError } from "@/lib/api/client";
import { auth, me as meApi } from "@/lib/api/endpoints";
import { qk } from "@/lib/api/queries";
import type { MeResponse } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/** Where the "confirm your e-mail" card lives. Every "go to the pending step" link points here. */
export const EMAIL_CONFIRMATION_PATH = "/painel/seguranca";
export const EMAIL_CONFIRMATION_ID = "confirmar-email";
export const EMAIL_CONFIRMATION_HREF = `${EMAIL_CONFIRMATION_PATH}#${EMAIL_CONFIRMATION_ID}`;

/** The backend allows one resend per minute. */
export const RESEND_COOLDOWN_MS = 60_000;

/**
 * True when an error means "confirm your e-mail first". The contract names the code
 * `email-not-verified`; any 409 for an account we know is unconfirmed counts too, so the
 * user always gets the way out even if the backend words it differently.
 */
export function isEmailNotVerifiedError(error: unknown, me?: MeResponse | null): error is ApiError {
  if (!isApiError(error)) return false;
  if (error.code === "email-not-verified") return true;
  return me?.emailVerified === false && error.status === 409;
}

/* ---------------------------------------------------------- shared cooldown */

// Shared by every resend button on the page, so the banner and the card agree on the wait.
let cooldownUntil = 0;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
function startCooldown() {
  cooldownUntil = Date.now() + RESEND_COOLDOWN_MS;
  listeners.forEach((l) => l());
}
/** For tests. */
export function resetResendCooldown() {
  cooldownUntil = 0;
  listeners.forEach((l) => l());
}

export function useResendConfirmationEmail() {
  const until = useSyncExternalStore(subscribe, () => cooldownUntil, () => 0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());
    if (until <= Date.now()) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= until) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [until]);

  const mutation = useMutation({
    mutationFn: auth.resendEmailVerification,
    onSuccess: () => {
      startCooldown();
      toast.success("Enviamos um novo link de confirmação. Confira também a caixa de spam.");
    },
    onError: (e) => {
      if (isApiError(e) && e.status === 429) {
        startCooldown();
        toast.error("Aguarde um minuto para pedir outro e-mail.");
      } else toast.error(e.message);
    },
  });

  return {
    resend: () => mutation.mutate(),
    pending: mutation.isPending,
    sent: mutation.isSuccess,
    secondsLeft: Math.max(0, Math.ceil((until - now) / 1000)),
  };
}

/** Re-reads the account to see whether the link was opened (possibly in another tab or device). */
export function useRecheckEmailVerified() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const me = await meApi.get();
      qc.setQueryData(qk.me, me);
      qc.invalidateQueries({ queryKey: qk.activation });
      return me.emailVerified;
    },
    onSuccess: (verified) =>
      verified
        ? toast.success("E-mail confirmado!")
        : toast.error("Seu e-mail ainda não foi confirmado. Abra o link que enviamos."),
    onError: (e) => toast.error(e.message),
  });
}

/** Takes the user to the "confirm your e-mail" card, from anywhere in the dashboard. */
export function useGoToEmailConfirmation() {
  const router = useRouter();
  const pathname = usePathname();
  return () => {
    if (pathname === EMAIL_CONFIRMATION_PATH) {
      const el = document.getElementById(EMAIL_CONFIRMATION_ID);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus({ preventScroll: true });
        return;
      }
    }
    router.push(EMAIL_CONFIRMATION_HREF);
  };
}

/* ---------------------------------------------------------- UI */

export function ResendConfirmationButton({
  className,
  size = "sm",
  variant = "outline",
}: {
  className?: string;
  size?: "sm" | "md";
  variant?: "outline" | "primary" | "secondary";
}) {
  const { resend, pending, secondsLeft } = useResendConfirmationEmail();
  return (
    <Button type="button" size={size} variant={variant} className={className} loading={pending} disabled={secondsLeft > 0} onClick={resend}>
      <RotateCw className="size-4" />
      {secondsLeft > 0 ? `Reenviar em ${secondsLeft}s` : "Reenviar e-mail de confirmação"}
    </Button>
  );
}

/**
 * The pending step itself: shown at the top of "Conta e segurança" while the e-mail is not confirmed.
 * Links elsewhere jump here with #confirmar-email.
 */
export function EmailConfirmationCard({ email }: { email: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const recheck = useRecheckEmailVerified();

  // Arriving from a link (…#confirmar-email): focus the card so it is highlighted and read out.
  useEffect(() => {
    if (window.location.hash === `#${EMAIL_CONFIRMATION_ID}`) {
      ref.current?.scrollIntoView({ block: "center" });
      ref.current?.focus({ preventScroll: true });
    }
  }, []);

  return (
    <Card
      ref={ref}
      id={EMAIL_CONFIRMATION_ID}
      tabIndex={-1}
      aria-labelledby="confirmar-email-title"
      className="scroll-mt-24 border-amber-400/30 bg-amber-400/5 outline-none focus:ring-2 focus:ring-amber-400/60"
    >
      <div className="flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-400/15 text-amber-300">
          <MailWarning className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="confirmar-email-title" className="font-display text-lg font-bold text-white">
            Confirme seu e-mail
          </h2>
          <p className="mt-1 text-sm text-ink-300">
            Enviamos um link de confirmação para <strong className="text-white">{email}</strong>. Você precisa confirmar o e-mail antes de ligar a
            verificação em duas etapas e de ativar sua página de doação.
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-400">
            <li>Não chegou? Confira a caixa de spam e as abas de promoções.</li>
            <li>O link vale por pouco tempo. Se expirou, peça outro.</li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <ResendConfirmationButton variant="primary" />
            <Button type="button" size="sm" variant="outline" loading={recheck.isPending} onClick={() => recheck.mutate()}>
              <MailCheck className="size-4" /> Já confirmei
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

/** Inline explanation + shortcut, shown where an action failed because the e-mail is not confirmed. */
export function EmailNotVerifiedAlert({ action, className, onNavigate }: { action: string; className?: string; onNavigate?: () => void }) {
  const goToCard = useGoToEmailConfirmation();
  const goTo = () => {
    onNavigate?.();
    goToCard();
  };
  return (
    <div role="alert" className={cn("rounded-xl border border-amber-400/25 bg-amber-400/8 p-4 text-sm text-amber-100", className)}>
      <p className="flex items-start gap-2">
        <MailWarning className="mt-0.5 size-4 shrink-0 text-amber-300" />
        <span>Antes de {action}, confirme seu e-mail. É rápido: abra o link que enviamos ou peça outro.</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={goTo}>
          Confirmar e-mail agora
        </Button>
        <ResendConfirmationButton />
      </div>
    </div>
  );
}
