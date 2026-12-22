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
import { errorText } from "@/lib/api/client";
import { auth } from "@/lib/api/endpoints";

const schema = z
  .object({
    newPassword: z.string().min(10, "A senha precisa ter pelo menos 10 caracteres").max(64),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], message: "As senhas não conferem" });
type Values = z.infer<typeof schema>;

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const form = useForm<Values>({ resolver: zodResolver(schema) });
  const confirm = useMutation({ mutationFn: (v: Values) => auth.confirmPasswordReset({ token, newPassword: v.newPassword }) });

  if (!token) {
    return (
      <>
        <AuthHeading title="Link inválido">Este link de redefinição está incompleto. Peça um novo.</AuthHeading>
        <LinkButton href="/esqueci-senha" className="w-full">
          Pedir novo link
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
        <AuthHeading title="Senha alterada">Sua senha foi redefinida e as sessões abertas foram encerradas.</AuthHeading>
        <LinkButton href="/entrar" className="w-full">
          Entrar
        </LinkButton>
      </>
    );
  }

  return (
    <>
      <AuthHeading title="Crie uma nova senha">Escolha uma senha forte, com pelo menos 10 caracteres.</AuthHeading>
      <form onSubmit={form.handleSubmit((v) => confirm.mutate(v))} className="space-y-4" noValidate>
        <FormError>{confirm.error && errorText(confirm.error)}</FormError>
        <Field label="Nova senha" htmlFor="newPassword" error={form.formState.errors.newPassword?.message}>
          <Input id="newPassword" type="password" autoComplete="new-password" {...form.register("newPassword")} />
        </Field>
        <Field label="Confirme a nova senha" htmlFor="confirm" error={form.formState.errors.confirm?.message}>
          <Input id="confirm" type="password" autoComplete="new-password" {...form.register("confirm")} />
        </Field>
        <Button type="submit" className="w-full" loading={confirm.isPending}>
          Salvar nova senha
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
