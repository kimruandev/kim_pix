"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MailCheck, MailWarning, RotateCw } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { errorText, isApiError } from "@/lib/api/client";
import { auth, me as meApi } from "@/lib/api/endpoints";
import { qk } from "@/lib/api/queries";
import { useT } from "@/lib/texts/provider";

/** Where the "confirm your e-mail" card lives. Every "go to the pending step" link points here. */
export const EMAIL_CONFIRMATION_PATH = "/painel/seguranca";
export const EMAIL_CONFIRMATION_ID = "confirmar-email";
export const EMAIL_CONFIRMATION_HREF = `${EMAIL_CONFIRMATION_PATH}#${EMAIL_CONFIRMATION_ID}`;

/* ---------------------------------------------------------- shared cooldown */

// Shared by every resend button on the page, so the banner and the card agree on the wait.
let cooldownUntil = 0;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
/** The backend says how long to wait. */
function startCooldown(seconds: number | null | undefined) {
  cooldownUntil = Date.now() + (seconds ?? 0) * 1000;
  listeners.forEach((l) => l());
}
/** For tests. */
export function resetResendCooldown() {
  cooldownUntil = 0;
  listeners.forEach((l) => l());
}

export function useResendConfirmationEmail() {
  const t = useT();
  const until = useSyncExternalStore(subscribe, () => cooldownUntil, () => 0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());
    if (until <= Date.now()) return;
    const id = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= until) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [until]);

  const mutation = useMutation({
    mutationFn: auth.resendEmailVerification,
    onSuccess: (seconds) => {
      startCooldown(seconds);
      toast.success(t("components.account.email-verification.enviamos-um-novo-link-de-confirmacao"));
    },
    onError: (e) => {
      if (isApiError(e) && e.status === 429) startCooldown(e.problem.retryAfterSeconds);
      toast.error(errorText(e));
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
  const t = useT();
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
        ? toast.success(t("components.account.email-verification.e-mail-confirmado"))
        : toast.error(t("components.account.email-verification.seu-e-mail-ainda-nao-foi")),
    onError: (e) => toast.error(errorText(e)),
  });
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
  const t = useT();
  const { resend, pending, secondsLeft } = useResendConfirmationEmail();
  return (
    <Button type="button" size={size} variant={variant} className={className} loading={pending} disabled={secondsLeft > 0} onClick={resend}>
      <RotateCw className="size-4" />
      {secondsLeft > 0 ? t("components.account.email-verification.reenviar-em-s", { secondsLeft }) : t("components.account.email-verification.reenviar-e-mail-de-confirmacao")}
    </Button>
  );
}

/**
 * The pending step itself: shown at the top of "Conta e segurança" while the e-mail is not confirmed.
 * Links elsewhere jump here with #confirmar-email.
 */
export function EmailConfirmationCard({ email }: { email: string }) {
  const t = useT();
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
            {t("components.account.email-verification.confirme-seu-e-mail")}
          </h2>
          <p className="mt-1 text-sm text-ink-300">
            {t.rich("components.account.email-verification.enviamos-um-link-de-confirmacao-para", { email, strong: (c) => <strong className="text-white">{c}</strong> })}
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-400">
            <li>{t("components.account.email-verification.nao-chegou-confira-a-caixa-de")}</li>
            <li>{t("components.account.email-verification.o-link-vale-por-pouco-tempo")}</li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <ResendConfirmationButton variant="primary" />
            <Button type="button" size="sm" variant="outline" loading={recheck.isPending} onClick={() => recheck.mutate()}>
              <MailCheck className="size-4" />{" "}{t("components.account.email-verification.ja-confirmei")}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
