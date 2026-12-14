"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { EMAIL_CONFIRMATION_HREF, ResendConfirmationButton } from "@/components/account/email-verification";
import { AuthHeading } from "@/components/auth/auth-heading";
import { LinkButton } from "@/components/ui/button";
import { auth } from "@/lib/api/endpoints";
import { qk, useMe } from "@/lib/api/queries";

function Confirm() {
  const token = useSearchParams().get("token") ?? "";
  const qc = useQueryClient();
  const me = useMe();
  const confirm = useMutation({
    mutationFn: () => auth.confirmEmail({ token }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.me }),
  });
  const started = useRef(false);

  useEffect(() => {
    if (token && !started.current) {
      started.current = true;
      confirm.mutate();
    }
  }, [token, confirm]);

  if (!token || confirm.isError) {
    return (
      <>
        <XCircle className="mb-6 size-12 text-red-400" />
        <AuthHeading title="Não foi possível confirmar">
          {confirm.error?.message ?? "O link está incompleto."}{" "}
          {me.data ? `Peça um novo link para ${me.data.email}.` : "Entre na sua conta para pedir um novo link de confirmação."}
        </AuthHeading>
        {me.data ? (
          <div className="space-y-3">
            <ResendConfirmationButton size="md" variant="primary" className="w-full" />
            <LinkButton href={EMAIL_CONFIRMATION_HREF} variant="outline" className="w-full">
              Ir para o painel
            </LinkButton>
          </div>
        ) : (
          <LinkButton href={`/entrar?returnTo=${encodeURIComponent(EMAIL_CONFIRMATION_HREF)}`} className="w-full">
            Entrar e pedir um novo link
          </LinkButton>
        )}
      </>
    );
  }

  if (confirm.isSuccess) {
    return (
      <>
        <CheckCircle2 className="mb-6 size-12 text-brand-300" />
        <AuthHeading title="E-mail confirmado!">Tudo certo. Agora você já pode ativar sua página de doação.</AuthHeading>
        <LinkButton href="/painel" className="w-full">
          Ir para o painel
        </LinkButton>
      </>
    );
  }

  return (
    <div className="flex items-center gap-3 text-ink-300">
      <Loader2 className="size-5 animate-spin text-brand-300" /> Confirmando seu e-mail…
    </div>
  );
}

export default function ConfirmEmailPage() {
  return (
    <Suspense>
      <Confirm />
    </Suspense>
  );
}
