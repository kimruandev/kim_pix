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
import { isApiError } from "@/lib/api/client";
import { auth } from "@/lib/api/endpoints";
import { qk } from "@/lib/api/queries";
import { safeReturnTo } from "@/lib/utils";

export function MfaForm() {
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
    onSuccess: () => toast.success("Enviamos um novo código."),
    onError: (e) => toast.error(isApiError(e) && e.status === 429 ? "Aguarde um minuto para pedir outro código." : e.message),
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
        <AuthHeading title="Sessão expirada">
          Não há login aguardando código, ou o tempo de 10 minutos acabou. Entre novamente.
        </AuthHeading>
        <LinkButton href="/entrar" className="w-full">
          Voltar para o login
        </LinkButton>
      </>
    );
  }

  const isApp = pending.data?.method === "APP_TOTP";
  const err = verify.error
    ? isApiError(verify.error) && verify.error.status === 429
      ? "Muitas tentativas. Aguarde alguns minutos."
      : isApiError(verify.error) && verify.error.status === 401
        ? "O tempo acabou. Entre novamente."
        : isApiError(verify.error) && verify.error.status === 400
          ? "Código inválido. Confira e tente de novo."
          : verify.error.message
    : null;

  return (
    <>
      <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-brand-400/10 text-brand-300">
        {isApp ? <Smartphone className="size-7" /> : <Mail className="size-7" />}
      </div>
      <AuthHeading title="Verificação em duas etapas">
        {recovery
          ? "Digite um dos seus códigos de recuperação."
          : isApp
            ? "Abra seu aplicativo autenticador e digite o código de 6 dígitos."
            : "Enviamos um código de 6 dígitos para o seu e-mail."}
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
        <Button type="submit" className="w-full" loading={verify.isPending} disabled={code.length < 6}>
          Verificar e entrar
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
            {recovery ? "Usar código do aplicativo" : "Usar código de recuperação"}
          </button>
        ) : (
          <button className="text-ink-400 hover:text-brand-300 disabled:opacity-50" disabled={resend.isPending} onClick={() => resend.mutate()}>
            Reenviar código
          </button>
        )}
        <Link href="/entrar" className="text-ink-400 hover:text-white">
          Cancelar
        </Link>
      </div>
    </>
  );
}
