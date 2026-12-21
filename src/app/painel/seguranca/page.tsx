"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, Download, KeyRound, Mail, ShieldCheck, Smartphone, UserRound } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { AgeConfirmationCard } from "@/components/account/age-confirmation";
import {
  EmailConfirmationCard,
  EmailNotVerifiedAlert,
  isEmailNotVerifiedError,
  useGoToEmailConfirmation,
} from "@/components/account/email-verification";
import { PageTitle } from "@/components/dashboard/page-title";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { CodeInput } from "@/components/ui/code-input";
import { Field, FormError, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { isApiError } from "@/lib/api/client";
import { me as meApi, mfa } from "@/lib/api/endpoints";
import { qk, useMe, useMfaStatus } from "@/lib/api/queries";
import type { TotpSetupResponse } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { displayNameSchema, passwordSchema } from "@/lib/validation";

export default function SecurityPage() {
  const { data: me } = useMe();
  return (
    <>
      <PageTitle title="Conta e segurança">Seu nome, sua idade, sua senha e a verificação em duas etapas.</PageTitle>
      <div className="space-y-6">
        {me && !me.emailVerified && <EmailConfirmationCard email={me.email} />}
        <ProfileCard />
        {me && <AgeConfirmationCard userId={me.id} />}
        <MfaCard />
        <PasswordCard />
      </div>
    </>
  );
}

/* ------------------------------------------------------------ display name */

function ProfileCard() {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const form = useForm<{ displayName: string }>({
    resolver: zodResolver(z.object({ displayName: displayNameSchema })),
    values: { displayName: me?.displayName ?? "" },
  });
  const save = useMutation({
    mutationFn: meApi.update,
    onSuccess: (data) => {
      qc.setQueryData(qk.me, data);
      toast.success("Nome atualizado.");
    },
    onError: (e) => {
      if (isApiError(e) && e.status === 409) form.setError("displayName", { message: "Este nome já está em uso." });
    },
  });

  return (
    <Card>
      <CardHeader icon={<UserRound className="size-5" />} title="Perfil" description={me ? `${me.email} · conta criada em ${formatDate(me.createdAt)}` : undefined} />
      <form onSubmit={form.handleSubmit((v) => save.mutate(v))} className="flex flex-col gap-3 sm:flex-row sm:items-start" noValidate>
        <Field className="flex-1" error={form.formState.errors.displayName?.message} hint="Aparece na sua página de doação.">
          <Input aria-label="Nome de exibição" {...form.register("displayName")} />
        </Field>
        <Button type="submit" variant="secondary" loading={save.isPending}>
          Salvar
        </Button>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------ password */

function PasswordCard() {
  const { data: me } = useMe();
  const form = useForm<{ newPassword: string; confirm: string }>({
    resolver: zodResolver(
      z
        .object({ newPassword: passwordSchema, confirm: z.string() })
        .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], message: "As senhas não conferem" }),
    ),
    defaultValues: { newPassword: "", confirm: "" },
  });
  const change = useMutation({
    mutationFn: (v: { newPassword: string }) => meApi.changePassword({ newPassword: v.newPassword }),
    onSuccess: () => {
      form.reset();
      toast.success("Senha salva. As outras sessões foram encerradas.");
    },
  });

  return (
    <Card>
      <CardHeader
        icon={<KeyRound className="size-5" />}
        title={me?.hasPassword === false ? "Criar senha" : "Trocar senha"}
        description={me?.hasPassword === false ? "Você entrou com o Google. Crie uma senha para entrar também com e-mail." : "Vamos pedir um código para confirmar que é você."}
      />
      <form onSubmit={form.handleSubmit((v) => change.mutate(v))} className="grid gap-4 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2">
          <FormError>{change.error?.message}</FormError>
        </div>
        <Field label="Nova senha" htmlFor="np" error={form.formState.errors.newPassword?.message}>
          <Input id="np" type="password" autoComplete="new-password" {...form.register("newPassword")} />
        </Field>
        <Field label="Confirme" htmlFor="npc" error={form.formState.errors.confirm?.message}>
          <Input id="npc" type="password" autoComplete="new-password" {...form.register("confirm")} />
        </Field>
        <div className="flex justify-end sm:col-span-2">
          <Button type="submit" variant="secondary" loading={change.isPending}>
            Salvar senha
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------ MFA */

function MfaCard() {
  const qc = useQueryClient();
  const status = useMfaStatus();
  const { data: me } = useMe();
  const goToEmailConfirmation = useGoToEmailConfirmation();
  const [setup, setSetup] = useState<TotpSetupResponse | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [blockedByEmail, setBlockedByEmail] = useState(false);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: qk.me });
    qc.invalidateQueries({ queryKey: qk.activation });
  };

  /** Turning a method on failed. If the e-mail is not confirmed, say so and point to that step. */
  const onEnableError = (e: Error) => {
    if (isEmailNotVerifiedError(e, me)) {
      setBlockedByEmail(true);
      toast.error("Confirme seu e-mail para ligar a verificação em duas etapas.", {
        action: { label: "Confirmar e-mail", onClick: goToEmailConfirmation },
      });
      return;
    }
    if (isApiError(e, "step-up-required")) return; // the user closed the "confirm it's you" dialog
    toast.error(e.message);
  };

  const startTotp = useMutation({
    mutationFn: mfa.startTotp,
    onSuccess: (s) => {
      setCode("");
      setSetup(s);
    },
    onError: onEnableError,
  });
  const confirmTotp = useMutation({
    mutationFn: () => mfa.confirmTotp({ code }),
    onSuccess: (r) => {
      setSetup(null);
      setCodes(r.recoveryCodes);
      refresh();
    },
  });
  const enableEmail = useMutation({
    mutationFn: mfa.enableEmail,
    onSuccess: (s) => {
      qc.setQueryData(qk.mfa, s);
      refresh();
      toast.success("Verificação por e-mail ligada.");
    },
    onError: onEnableError,
  });
  const disable = useMutation({
    mutationFn: mfa.disable,
    onSuccess: () => {
      refresh();
      toast.success("Verificação em duas etapas desligada.");
    },
    onError: (e) =>
      toast.error(isApiError(e, "mfa-required") ? "Criadores não podem desligar a verificação, só trocar de método." : e.message),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.mfa }),
  });
  const regen = useMutation({
    mutationFn: mfa.regenerateRecoveryCodes,
    onSuccess: (r) => {
      setCodes(r.recoveryCodes);
      qc.invalidateQueries({ queryKey: qk.mfa });
    },
    onError: (e) => toast.error(e.message),
  });

  if (status.isLoading) return <Skeleton className="h-56 rounded-2xl" />;
  const s = status.data;
  const method = s?.method ?? null;

  return (
    <Card>
      <CardHeader
        icon={<ShieldCheck className="size-5" />}
        title="Verificação em duas etapas"
        description="Cada login pede um código além da senha. Obrigatório para criadores."
        action={method ? <Badge tone="brand">Ligada</Badge> : <Badge tone="warn">Desligada</Badge>}
      />

      {blockedByEmail && me?.emailVerified === false && (
        <EmailNotVerifiedAlert action="ligar a verificação em duas etapas" className="mb-5" />
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <MethodOption
          icon={<Smartphone className="size-5" />}
          title="Aplicativo autenticador"
          text="Google Authenticator, Authy, 1Password… Mais seguro."
          active={method === "APP_TOTP"}
          activeInfo={
            method === "APP_TOTP" && (
              <>
                {s?.recoveryCodesRemaining ?? 0} códigos de recuperação restantes ·{" "}
                <button className="text-brand-300 hover:underline" onClick={() => regen.mutate()} disabled={regen.isPending}>
                  gerar novos
                </button>
              </>
            )
          }
          onSelect={() => startTotp.mutate()}
          loading={startTotp.isPending}
        />
        <MethodOption
          icon={<Mail className="size-5" />}
          title="Código por e-mail"
          text="Um código de 6 dígitos chega no seu e-mail a cada login."
          active={method === "EMAIL_OTP"}
          onSelect={() => enableEmail.mutate()}
          loading={enableEmail.isPending}
        />
      </div>

      {method && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/6 pt-5 text-sm text-ink-400">
          <span>Ligada desde {formatDate(s?.enabledAt)}.</span>
          {s?.canDisable ? (
            <Button variant="danger" size="sm" loading={disable.isPending} onClick={() => disable.mutate()}>
              Desligar
            </Button>
          ) : (
            <span>Criadores podem trocar de método, mas não desligar.</span>
          )}
        </div>
      )}

      {/* TOTP setup */}
      <Modal open={!!setup} onClose={() => setSetup(null)} title="Configurar aplicativo" description="Escaneie o QR Code no seu aplicativo autenticador e digite o código que ele mostrar.">
        {setup && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              confirmTotp.mutate();
            }}
          >
            <div className="mx-auto w-fit rounded-2xl bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={setup.qrCode} alt="QR Code para o aplicativo autenticador" className="size-48" />
            </div>
            <details className="text-center text-xs text-ink-400">
              <summary className="cursor-pointer hover:text-white">Não consegue ler o QR Code?</summary>
              <p className="mt-2 font-mono text-sm break-all text-ink-100 select-all">{setup.secret}</p>
            </details>
            <CodeInput value={code} onChange={setCode} autoFocus />
            <FormError>
              {confirmTotp.error &&
                (isApiError(confirmTotp.error, "totp-setup-expired") ? "A configuração expirou. Comece de novo." : "Código inválido.")}
            </FormError>
            <Button type="submit" className="w-full" loading={confirmTotp.isPending} disabled={code.length !== 6}>
              Ativar
            </Button>
          </form>
        )}
      </Modal>

      {/* Recovery codes, shown once */}
      <Modal open={!!codes} onClose={() => setCodes(null)} title="Guarde seus códigos de recuperação" description="Eles só aparecem agora. Use um deles se perder acesso ao aplicativo. Cada código vale uma vez.">
        {codes && (
          <>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-ink-950 p-4 font-mono text-sm text-ink-100">
              {codes.map((c) => (
                <span key={c}>{c}</span>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  navigator.clipboard.writeText(codes.join("\n"));
                  toast.success("Copiado.");
                }}
              >
                <Copy className="size-4" /> Copiar
              </Button>
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(new Blob([codes.join("\n")], { type: "text/plain" }));
                  a.download = "kimpix-codigos-de-recuperacao.txt";
                  a.click();
                }}
              >
                <Download className="size-4" /> Baixar
              </Button>
            </div>
            <Button className="mt-3 w-full" onClick={() => setCodes(null)}>
              Já guardei
            </Button>
          </>
        )}
      </Modal>
    </Card>
  );
}

function MethodOption({
  icon,
  title,
  text,
  active,
  activeInfo,
  onSelect,
  loading,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  active: boolean;
  activeInfo?: React.ReactNode;
  onSelect: () => void;
  loading: boolean;
}) {
  return (
    <div className={`flex flex-col rounded-xl border p-5 ${active ? "border-brand-400/50 bg-brand-400/5" : "border-white/10"}`}>
      <div className="flex items-center gap-3">
        <div className={`grid size-10 place-items-center rounded-xl ${active ? "bg-brand-400 text-ink-950" : "bg-white/5 text-ink-300"}`}>{icon}</div>
        <p className="font-semibold text-white">{title}</p>
      </div>
      <p className="mt-3 flex-1 text-sm text-ink-400">{text}</p>
      {active ? (
        <p className="mt-4 text-xs text-ink-300">{activeInfo ?? "Método em uso."}</p>
      ) : (
        <Button variant="outline" size="sm" className="mt-4 self-start" loading={loading} onClick={onSelect}>
          Usar este método
        </Button>
      )}
    </div>
  );
}
