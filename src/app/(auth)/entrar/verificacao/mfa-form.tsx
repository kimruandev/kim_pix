"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, Smartphone } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AuthHeading } from "@/components/auth/auth-heading";
import { Button, LinkButton } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/card";
import { CodeInput } from "@/components/ui/code-input";
import { FormError } from "@/components/ui/form";
import { errorText } from "@/lib/api/client";
import { auth } from "@/lib/api/endpoints";
import { qk } from "@/lib/api/queries";
import { safeReturnTo } from "@/lib/utils";
import { useFormRules, useT } from "@/lib/texts/provider";

export function MfaForm() {
  const t = useT();
  const { minLength: codeLength = 0 } = useFormRules().oneTimeCode;
  const router = useRouter();
  const qc = useQueryClient();
  const returnTo = safeReturnTo(useSearchParams().get("returnTo"));
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState(false);

  const pending = useQuery({ queryKey: ["auth", "mfa-pending"], queryFn: auth.pendingMfa, retry: false });

  const verify = useMutation({
    mutationFn: () => auth.verifyMfa({ code }),
    onSuccess: (me) => {
      qc.setQueryData(qk.me, me);
      router.push(returnTo);
    },
  });

  const resend = useMutation({
    mutationFn: auth.resendMfaEmailCode,
    onSuccess: () => toast.success(t("entrar.verificacao.mfa-form.enviamos-um-novo-codigo")),
    onError: (e) => toast.error(errorText(e)),
  });

  if (pending.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (pending.isError) {
    return (
      <>
        <AuthHeading title={t("entrar.verificacao.mfa-form.sessao-expirada")}>
          {errorText(pending.error)}
        </AuthHeading>
        <LinkButton href="/entrar" className="w-full">
          {t("entrar.verificacao.mfa-form.voltar-para-o-login")}
        </LinkButton>
      </>
    );
  }

  const isApp = pending.data?.method === "APP_TOTP";
  const err = verify.error && errorText(verify.error);

  return (
    <>
      <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-brand-400/10 text-brand-300">
        {isApp ? <Smartphone className="size-7" /> : <Mail className="size-7" />}
      </div>
      <AuthHeading title={t("entrar.verificacao.mfa-form.verificacao-em-duas-etapas")}>
        {recovery
          ? t("entrar.verificacao.mfa-form.digite-um-dos-seus-codigos-de")
          : isApp
            ? t("entrar.verificacao.mfa-form.abra-seu-aplicativo-autenticador-e-digite", { codeLength })
            : t("entrar.verificacao.mfa-form.enviamos-um-codigo-de-6-digitos", { codeLength })}
      </AuthHeading>

      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          verify.mutate();
        }}
      >
        <CodeInput value={code} onChange={setCode} allowRecovery={recovery} autoFocus />
        <FormError>{err}</FormError>
        <Button type="submit" className="w-full" loading={verify.isPending} disabled={code.length < codeLength}>
          {t("entrar.verificacao.mfa-form.verificar-e-entrar")}
        </Button>
      </form>

      <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm">
        {isApp ? (
          <button
            className="text-ink-400 hover:text-brand-300"
            onClick={() => {
              setRecovery((v) => !v);
              setCode("");
            }}
          >
            {recovery ? t("entrar.verificacao.mfa-form.usar-codigo-do-aplicativo") : t("entrar.verificacao.mfa-form.usar-codigo-de-recuperacao")}
          </button>
        ) : (
          <button className="text-ink-400 hover:text-brand-300 disabled:opacity-50" disabled={resend.isPending} onClick={() => resend.mutate()}>
            {t("entrar.verificacao.mfa-form.reenviar-codigo")}
          </button>
        )}
        <Link href="/entrar" className="text-ink-400 hover:text-white">
          {t("entrar.verificacao.mfa-form.cancelar")}
        </Link>
      </div>
    </>
  );
}
