"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthHeading, GoogleIcon } from "@/components/auth/auth-heading";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { useRetryWait } from "@/components/ui/use-retry-wait";
import { errorText } from "@/lib/api/client";
import { auth } from "@/lib/api/endpoints";
import { qk } from "@/lib/api/queries";
import { safeReturnTo } from "@/lib/utils";
import { useT } from "@/lib/texts/provider";
import type { T } from "@/lib/texts/t";

const schema = (t: T) =>
  z.object({
    email: z.email(t("entrar.login-form.informe-um-e-mail-valido")),
    password: z.string().min(1, t("entrar.login-form.informe-a-senha")),
  });
type Values = z.infer<ReturnType<typeof schema>>;

/** Why a Google login failed, as the backend writes in ?erro=. */
const GOOGLE_ERRORS = ["google-cancelado", "conta-suspensa", "google-email-nao-verificado", "google-outra-conta", "google-falhou"] as const;

export function LoginForm() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const returnTo = safeReturnTo(params.get("returnTo"));
  const oauthError = params.get("erro");
  const [show, setShow] = useState(false);

  const providers = useQuery({ queryKey: qk.providers, queryFn: auth.providers, staleTime: Infinity });
  const form = useForm<Values>({ resolver: zodResolver(schema(t)) });

  const login = useMutation({
    mutationFn: auth.login,
    onSuccess: (r) => {
      if (r.kind === "mfa") {
        router.push(`/entrar/verificacao?returnTo=${encodeURIComponent(returnTo)}`);
      } else {
        qc.setQueryData(qk.me, r.me);
        router.push(returnTo);
      }
    },
  });

  const wait = useRetryWait(login.error);
  const errorMsg = login.error
    ? errorText(login.error)
    : oauthError
      ? // Anyone can write a link with another code: it is never shown.
        t(`entrar.login-form.erro.${GOOGLE_ERRORS.find((code) => code === oauthError) ?? "google-falhou"}`)
      : null;

  function google() {
    const url = providers.data?.googleLoginUrl;
    if (!url) return;
    const sep = url.includes("?") ? "&" : "?";
    window.location.href = `${url}${sep}returnTo=${encodeURIComponent(returnTo)}`;
  }

  return (
    <>
      <AuthHeading title={t("entrar.login-form.bem-vindo-de-volta")}>{t("entrar.login-form.entre-para-acessar-seu-painel")}</AuthHeading>

      {providers.data?.google && (
        <>
          <Button type="button" variant="secondary" className="w-full" onClick={google}>
            <GoogleIcon />{" "}{t("entrar.login-form.continuar-com-google")}
          </Button>
          <div className="my-6 flex items-center gap-3 text-xs text-ink-400">
            <span className="h-px flex-1 bg-white/8" />{" "}{t("entrar.login-form.ou-com-e-mail")}{" "}<span className="h-px flex-1 bg-white/8" />
          </div>
        </>
      )}

      <form onSubmit={form.handleSubmit((v) => login.mutate(v))} className="space-y-4" noValidate>
        <FormError>{errorMsg}</FormError>
        <Field label={t("entrar.login-form.e-mail")} htmlFor="email" error={form.formState.errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder={t("entrar.login-form.voce-exemplo-com")} {...form.register("email")} />
        </Field>
        <Field
          label={
            <span className="flex justify-between">
              {t.rich("entrar.login-form.senha-esqueci-minha-senha", { link: (c) => <Link href="/esqueci-senha" className="text-xs text-brand-300 hover:underline">{c}</Link> })}
            </span>
          }
          htmlFor="password"
          error={form.formState.errors.password?.message}
        >
          <div className="relative">
            <Input id="password" type={show ? "text" : "password"} autoComplete="current-password" className="pr-11" {...form.register("password")} />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-ink-400 hover:text-white"
              aria-label={show ? t("entrar.login-form.ocultar-senha") : t("entrar.login-form.mostrar-senha")}
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        <Button type="submit" className="w-full" loading={login.isPending} wait={wait}>
          {t("entrar.login-form.entrar")}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-ink-400">
        {t.rich("entrar.login-form.ainda-nao-tem-conta-criar-conta", { link: (c) => <Link href="/cadastro" className="font-semibold text-brand-300 hover:underline">{c}</Link> })}
      </p>
    </>
  );
}
