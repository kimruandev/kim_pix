"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, MailCheck } from "lucide-react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthHeading } from "@/components/auth/auth-heading";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { useRetryWait } from "@/components/ui/use-retry-wait";
import { auth } from "@/lib/api/endpoints";
import { useT } from "@/lib/texts/provider";
import { errorText } from "@/lib/api/client";
import type { T } from "@/lib/texts/t";

const schema = (t: T) => z.object({ email: z.email(t("esqueci-senha.informe-um-e-mail-valido")) });
type Values = z.infer<ReturnType<typeof schema>>;

export default function ForgotPasswordPage() {
  const t = useT();
  const form = useForm<Values>({ resolver: zodResolver(schema(t)) });
  const reset = useMutation({ mutationFn: auth.requestPasswordReset });
  const wait = useRetryWait(reset.error);

  return (
    <>
      <Link href="/entrar" className="mb-8 inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-white">
        <ArrowLeft className="size-4" />{" "}{t("esqueci-senha.voltar")}
      </Link>
      {reset.isSuccess ? (
        <>
          <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-brand-400/10 text-brand-300">
            <MailCheck className="size-7" />
          </div>
          <AuthHeading title={t("esqueci-senha.verifique-sua-caixa-de-entrada")}>
            {reset.data?.message ?? t("esqueci-senha.se-houver-uma-conta-com-esse")}
          </AuthHeading>
        </>
      ) : (
        <>
          <AuthHeading title={t("esqueci-senha.esqueceu-a-senha")}>{t("esqueci-senha.informe-seu-e-mail-e-enviaremos")}</AuthHeading>
          <form onSubmit={form.handleSubmit((v) => reset.mutate(v))} className="space-y-4" noValidate>
            <FormError>{reset.error && errorText(reset.error)}</FormError>
            <Field label={t("esqueci-senha.e-mail")} htmlFor="email" error={form.formState.errors.email?.message}>
              <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
            </Field>
            <Button type="submit" className="w-full" loading={reset.isPending} wait={wait}>
              {t("esqueci-senha.enviar-link")}
            </Button>
          </form>
        </>
      )}
    </>
  );
}
