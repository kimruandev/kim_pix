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
import { errorText } from "@/lib/api/client";
import { useT } from "@/lib/texts/provider";

function Confirm() {
  const t = useT();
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
        <AuthHeading title={t("confirmar-email.nao-foi-possivel-confirmar")}>
          {(confirm.error && errorText(confirm.error)) ?? t("confirmar-email.o-link-esta-incompleto")}{" "}
          {me.data ? t("confirmar-email.peca-um-novo-link-para", { email: me.data.email }) : t("confirmar-email.entre-na-sua-conta-para-pedir")}
        </AuthHeading>
        {me.data ? (
          <div className="space-y-3">
            <ResendConfirmationButton size="md" variant="primary" className="w-full" />
            <LinkButton href={EMAIL_CONFIRMATION_HREF} variant="outline" className="w-full">
              {t("confirmar-email.ir-para-o-painel")}
            </LinkButton>
          </div>
        ) : (
          <LinkButton href={`/entrar?returnTo=${encodeURIComponent(EMAIL_CONFIRMATION_HREF)}`} className="w-full">
            {t("confirmar-email.entrar-e-pedir-um-novo-link")}
          </LinkButton>
        )}
      </>
    );
  }

  if (confirm.isSuccess) {
    return (
      <>
        <CheckCircle2 className="mb-6 size-12 text-brand-300" />
        <AuthHeading title={t("confirmar-email.e-mail-confirmado")}>{t("confirmar-email.tudo-certo-agora-voce-ja-pode")}</AuthHeading>
        <LinkButton href="/painel" className="w-full">
          {t("confirmar-email.ir-para-o-painel")}
        </LinkButton>
      </>
    );
  }

  return (
    <div className="flex items-center gap-3 text-ink-300">
      <Loader2 className="size-5 animate-spin text-brand-300" />{" "}{t("confirmar-email.confirmando-seu-e-mail")}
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
