"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthHeading } from "@/components/auth/auth-heading";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { useRetryWait } from "@/components/ui/use-retry-wait";
import { errorText } from "@/lib/api/client";
import { auth } from "@/lib/api/endpoints";
import type { FormRules } from "@/lib/api/types";
import { useFormRules, useT } from "@/lib/texts/provider";
import type { T } from "@/lib/texts/t";
import { passwordSchema } from "@/lib/validation";

const schema = (t: T, r: FormRules) =>
  z
    .object({
      newPassword: passwordSchema(t, r),
      confirm: z.string(),
    })
    .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], message: t("redefinir-senha.as-senhas-nao-conferem") });
type Values = z.infer<ReturnType<typeof schema>>;

function ResetForm() {
  const t = useT();
  const rules = useFormRules();
  const token = useSearchParams().get("token") ?? "";
  const form = useForm<Values>({ resolver: zodResolver(schema(t, rules)) });
  const confirm = useMutation({ mutationFn: (v: Values) => auth.confirmPasswordReset({ token, newPassword: v.newPassword }) });
  const wait = useRetryWait(confirm.error);

  if (!token) {
    return (
      <>
        <AuthHeading title={t("redefinir-senha.link-invalido")}>{t("redefinir-senha.este-link-de-redefinicao-esta-incompleto")}</AuthHeading>
        <LinkButton href="/esqueci-senha" className="w-full">
          {t("redefinir-senha.pedir-novo-link")}
        </LinkButton>
      </>
    );
  }

  if (confirm.isSuccess) {
    return (
      <>
        <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-brand-400/10 text-brand-300">
          <CheckCircle2 className="size-7" />
        </div>
        <AuthHeading title={t("redefinir-senha.senha-alterada")}>{t("redefinir-senha.sua-senha-foi-redefinida-e-as")}</AuthHeading>
        <LinkButton href="/entrar" className="w-full">
          {t("redefinir-senha.entrar")}
        </LinkButton>
      </>
    );
  }

  return (
    <>
      <AuthHeading title={t("redefinir-senha.crie-uma-nova-senha")}>{t("redefinir-senha.escolha-uma-senha-forte-com-pelo", { minLength: rules.password.minLength })}</AuthHeading>
      <form onSubmit={form.handleSubmit((v) => confirm.mutate(v))} className="space-y-4" noValidate>
        <FormError>{confirm.error && errorText(confirm.error)}</FormError>
        <Field label={t("redefinir-senha.nova-senha")} htmlFor="newPassword" error={form.formState.errors.newPassword?.message}>
          <Input id="newPassword" type="password" autoComplete="new-password" {...form.register("newPassword")} />
        </Field>
        <Field label={t("redefinir-senha.confirme-a-nova-senha")} htmlFor="confirm" error={form.formState.errors.confirm?.message}>
          <Input id="confirm" type="password" autoComplete="new-password" {...form.register("confirm")} />
        </Field>
        <Button type="submit" className="w-full" loading={confirm.isPending} wait={wait}>
          {t("redefinir-senha.salvar-nova-senha")}
        </Button>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
