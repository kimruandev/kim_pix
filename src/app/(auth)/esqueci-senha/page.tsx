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
import { auth } from "@/lib/api/endpoints";

const schema = z.object({ email: z.email("Informe um e-mail válido") });
type Values = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const form = useForm<Values>({ resolver: zodResolver(schema) });
  const reset = useMutation({ mutationFn: auth.requestPasswordReset });

  return (
    <>
      <Link href="/entrar" className="mb-8 inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-white">
        <ArrowLeft className="size-4" /> Voltar
      </Link>
      {reset.isSuccess ? (
        <>
          <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-brand-400/10 text-brand-300">
            <MailCheck className="size-7" />
          </div>
          <AuthHeading title="Verifique sua caixa de entrada">
            {reset.data?.message ?? "Se houver uma conta com esse e-mail, enviamos um link para redefinir a senha."}
          </AuthHeading>
        </>
      ) : (
        <>
          <AuthHeading title="Esqueceu a senha?">Informe seu e-mail e enviaremos um link para criar uma nova.</AuthHeading>
          <form onSubmit={form.handleSubmit((v) => reset.mutate(v))} className="space-y-4" noValidate>
            <FormError>{reset.error?.message}</FormError>
            <Field label="E-mail" htmlFor="email" error={form.formState.errors.email?.message}>
              <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
            </Field>
            <Button type="submit" className="w-full" loading={reset.isPending}>
              Enviar link
            </Button>
          </form>
        </>
      )}
    </>
  );
}
