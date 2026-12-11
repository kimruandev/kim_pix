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
import { isApiError } from "@/lib/api/client";
import { auth } from "@/lib/api/endpoints";
import { qk } from "@/lib/api/queries";
import { displayNameSchema, passwordSchema } from "@/lib/validation";

const schema = z
  .object({
    displayName: displayNameSchema,
    email: z.email("Informe um e-mail válido").max(255),
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "As senhas não conferem" });
type Values = z.infer<typeof schema>;

export default function RegisterPage() {
  const providers = useQuery({ queryKey: qk.providers, queryFn: auth.providers, staleTime: Infinity });
  const form = useForm<Values>({ resolver: zodResolver(schema) });

  const register = useMutation({
    mutationFn: (v: Values) => auth.register({ displayName: v.displayName, email: v.email, password: v.password }),
    onError: (e) => {
      if (isApiError(e) && e.status === 409) form.setError("displayName", { message: "Este nome já está em uso." });
      if (isApiError(e)) for (const [k, m] of Object.entries(e.fieldErrors)) form.setError(k as keyof Values, { message: m });
    },
  });

  if (register.isSuccess) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-6 grid size-16 place-items-center rounded-2xl bg-brand-400/10 text-brand-300">
          <MailCheck className="size-8" />
        </div>
        <AuthHeading title="Confira seu e-mail">
          Enviamos um link de confirmação para <strong className="text-white">{form.getValues("email")}</strong>. Clique nele para
          ativar sua conta.
        </AuthHeading>
        <LinkButton href="/entrar" className="w-full">
          Ir para o login
        </LinkButton>
      </div>
    );
  }

  const e = form.formState.errors;
  const generic = register.error && !(isApiError(register.error) && register.error.status === 409) ? register.error.message : null;

  return (
    <>
      <AuthHeading title="Crie sua conta">Comece a receber apoio do seu público em minutos.</AuthHeading>

      {providers.data?.google && providers.data.googleLoginUrl && (
        <>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => (window.location.href = `${providers.data!.googleLoginUrl}?returnTo=%2Fpainel`)}
          >
            <GoogleIcon /> Cadastrar com Google
          </Button>
          <div className="my-6 flex items-center gap-3 text-xs text-ink-400">
            <span className="h-px flex-1 bg-white/8" /> ou com e-mail <span className="h-px flex-1 bg-white/8" />
          </div>
        </>
      )}

      <form onSubmit={form.handleSubmit((v) => register.mutate(v))} className="space-y-4" noValidate>
        <FormError>{generic}</FormError>
        <Field label="Nome de exibição" htmlFor="displayName" error={e.displayName?.message} hint="É o nome que aparece na sua página.">
          <Input id="displayName" autoComplete="nickname" placeholder="Ana Live" {...form.register("displayName")} />
        </Field>
        <Field label="E-mail" htmlFor="email" error={e.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="voce@exemplo.com" {...form.register("email")} />
        </Field>
        <Field label="Senha" htmlFor="password" error={e.password?.message} hint="Entre 10 e 64 caracteres.">
          <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
        </Field>
        <Field label="Confirme a senha" htmlFor="confirm" error={e.confirm?.message}>
          <Input id="confirm" type="password" autoComplete="new-password" {...form.register("confirm")} />
        </Field>
        <Button type="submit" className="w-full" loading={register.isPending}>
          Criar conta
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-ink-400">
        Já tem conta?{" "}
        <Link href="/entrar" className="font-semibold text-brand-300 hover:underline">
          Entrar
        </Link>
      </p>
    </>
  );
}
