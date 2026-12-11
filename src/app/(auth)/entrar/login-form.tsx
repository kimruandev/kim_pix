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
import { isApiError } from "@/lib/api/client";
import { auth } from "@/lib/api/endpoints";
import { qk } from "@/lib/api/queries";
import { safeReturnTo } from "@/lib/utils";

const schema = z.object({
  email: z.email("Informe um e-mail válido"),
  password: z.string().min(1, "Informe a senha"),
});
type Values = z.infer<typeof schema>;

const oauthErrors: Record<string, string> = {
  "oauth-failed": "Não foi possível entrar com o Google. Tente novamente.",
  "mfa-login-expired": "O tempo para digitar o código acabou. Entre de novo.",
};

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const returnTo = safeReturnTo(params.get("returnTo"));
  const oauthError = params.get("erro");
  const [show, setShow] = useState(false);

  const providers = useQuery({ queryKey: qk.providers, queryFn: auth.providers, staleTime: Infinity });
  const form = useForm<Values>({ resolver: zodResolver(schema) });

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

  const errorMsg = login.error
    ? isApiError(login.error) && login.error.status === 429
      ? "Muitas tentativas. Aguarde alguns minutos e tente de novo."
      : isApiError(login.error) && login.error.status === 401
        ? "E-mail ou senha incorretos."
        : login.error.message
    : oauthError
      ? (oauthErrors[oauthError] ?? "Não foi possível entrar. Tente novamente.")
      : null;

  function google() {
    const url = providers.data?.googleLoginUrl;
    if (!url) return;
    const sep = url.includes("?") ? "&" : "?";
    window.location.href = `${url}${sep}returnTo=${encodeURIComponent(returnTo)}`;
  }

  return (
    <>
      <AuthHeading title="Bem-vindo de volta">Entre para acessar seu painel.</AuthHeading>

      {providers.data?.google && (
        <>
          <Button type="button" variant="secondary" className="w-full" onClick={google}>
            <GoogleIcon /> Continuar com Google
          </Button>
          <div className="my-6 flex items-center gap-3 text-xs text-ink-400">
            <span className="h-px flex-1 bg-white/8" /> ou com e-mail <span className="h-px flex-1 bg-white/8" />
          </div>
        </>
      )}

      <form onSubmit={form.handleSubmit((v) => login.mutate(v))} className="space-y-4" noValidate>
        <FormError>{errorMsg}</FormError>
        <Field label="E-mail" htmlFor="email" error={form.formState.errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="voce@exemplo.com" {...form.register("email")} />
        </Field>
        <Field
          label={
            <span className="flex justify-between">
              Senha
              <Link href="/esqueci-senha" className="text-xs text-brand-300 hover:underline">
                Esqueci minha senha
              </Link>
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
              aria-label={show ? "Ocultar senha" : "Mostrar senha"}
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        <Button type="submit" className="w-full" loading={login.isPending}>
          Entrar
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-ink-400">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-semibold text-brand-300 hover:underline">
          Criar conta
        </Link>
      </p>
    </>
  );
}
