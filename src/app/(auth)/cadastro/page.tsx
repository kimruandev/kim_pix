"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthHeading, GoogleIcon } from "@/components/auth/auth-heading";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { useRetryWait } from "@/components/ui/use-retry-wait";
import { errorText, isApiError } from "@/lib/api/client";
import { auth } from "@/lib/api/endpoints";
import type { FormRules } from "@/lib/api/types";
import { qk } from "@/lib/api/queries";
import { displayNameSchema, passwordSchema } from "@/lib/validation";
import { useFormRules, useT } from "@/lib/texts/provider";
import type { T } from "@/lib/texts/t";

const schema = (t: T, r: FormRules) =>
  z
    .object({
      displayName: displayNameSchema(t, r),
      email: z.email(t("cadastro.informe-um-e-mail-valido")).max(r.accountEmail.maxLength ?? Infinity, t("lib.validation.maximo-de-caracteres", { maxLength: r.accountEmail.maxLength })),
      password: passwordSchema(t, r),
      confirm: z.string(),
    })
    .refine((v) => v.password === v.confirm, { path: ["confirm"], message: t("cadastro.as-senhas-nao-conferem") });
type Values = z.infer<ReturnType<typeof schema>>;

export default function RegisterPage() {
  const t = useT();
  const rules = useFormRules();
  const providers = useQuery({ queryKey: qk.providers, queryFn: auth.providers, staleTime: Infinity });
  const form = useForm<Values>({ resolver: zodResolver(schema(t, rules)) });

  const register = useMutation({
    mutationFn: (v: Values) => auth.register({ displayName: v.displayName, email: v.email, password: v.password }),
    onError: (e) => {
      if (isApiError(e)) for (const [k, m] of Object.entries(e.fieldErrors)) form.setError(k as keyof Values, { message: m });
    },
  });

  const wait = useRetryWait(register.error);

  if (register.isSuccess) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-6 grid size-16 place-items-center rounded-2xl bg-brand-400/10 text-brand-300">
          <MailCheck className="size-8" />
        </div>
        <AuthHeading title={t("cadastro.confira-seu-e-mail")}>
          {t.rich("cadastro.enviamos-um-link-de-confirmacao-para", { email: form.getValues("email"), strong: (c) => <strong className="text-white">{c}</strong> })}
        </AuthHeading>
        <LinkButton href="/entrar" className="w-full">
          {t("cadastro.ir-para-o-login")}
        </LinkButton>
      </div>
    );
  }

  const e = form.formState.errors;
  const generic = register.error && !(isApiError(register.error) && Object.keys(register.error.fieldErrors).length) ? errorText(register.error) : null;

  return (
    <>
      <AuthHeading title={t("cadastro.crie-sua-conta")}>{t("cadastro.comece-a-receber-apoio-do-seu")}</AuthHeading>

      {providers.data?.google && providers.data.googleLoginUrl && (
        <>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => (window.location.href = `${providers.data!.googleLoginUrl}?returnTo=%2Fpainel`)}
          >
            <GoogleIcon />{" "}{t("cadastro.cadastrar-com-google")}
          </Button>
          <div className="my-6 flex items-center gap-3 text-xs text-ink-400">
            <span className="h-px flex-1 bg-white/8" />{" "}{t("cadastro.ou-com-e-mail")}{" "}<span className="h-px flex-1 bg-white/8" />
          </div>
        </>
      )}

      <form onSubmit={form.handleSubmit((v) => register.mutate(v))} className="space-y-4" noValidate>
        <FormError>{generic}</FormError>
        <Field label={t("cadastro.nome-de-exibicao")} htmlFor="displayName" error={e.displayName?.message} hint={t("cadastro.e-o-nome-que-aparece-na")}>
          <Input id="displayName" autoComplete="nickname" placeholder={t("cadastro.ana-live")} {...form.register("displayName")} />
        </Field>
        <Field label={t("cadastro.e-mail")} htmlFor="email" error={e.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder={t("cadastro.voce-exemplo-com")} {...form.register("email")} />
        </Field>
        <Field label={t("cadastro.senha")} htmlFor="password" error={e.password?.message} hint={t("cadastro.entre-10-e-64-caracteres", { minLength: rules.password.minLength, maxLength: rules.password.maxLength })}>
          <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
        </Field>
        <Field label={t("cadastro.confirme-a-senha")} htmlFor="confirm" error={e.confirm?.message}>
          <Input id="confirm" type="password" autoComplete="new-password" {...form.register("confirm")} />
        </Field>
        <Button type="submit" className="w-full" loading={register.isPending} wait={wait}>
          {t("cadastro.criar-conta")}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-ink-400">
        {t.rich("cadastro.ja-tem-conta-entrar", { link: (c) => <Link href="/entrar" className="font-semibold text-brand-300 hover:underline">{c}</Link> })}
      </p>
    </>
  );
}
