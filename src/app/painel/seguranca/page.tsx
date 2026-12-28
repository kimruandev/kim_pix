"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, Download, KeyRound, Mail, ShieldCheck, Smartphone, UserRound } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { AgeConfirmationCard } from "@/components/account/age-confirmation";
import { EmailConfirmationCard } from "@/components/account/email-verification";
import { RankingCard } from "@/components/account/ranking-preference";
import { PageTitle } from "@/components/dashboard/page-title";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { CodeInput } from "@/components/ui/code-input";
import { Field, FormError, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { errorText, isApiError } from "@/lib/api/client";
import { me as meApi, mfa } from "@/lib/api/endpoints";
import { qk, useMe, useMfaStatus } from "@/lib/api/queries";
import type { TotpSetupResponse } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { displayNameSchema, passwordSchema } from "@/lib/validation";
import { useFormRules, useT } from "@/lib/texts/provider";

export default function SecurityPage() {
  const t = useT();
  const { data: me } = useMe();
  return (
    <>
      <PageTitle title={t("painel.seguranca.conta-e-seguranca")}>{t("painel.seguranca.seu-nome-sua-idade-sua-senha")}</PageTitle>
      <div className="space-y-6">
        {me && !me.emailVerified && <EmailConfirmationCard email={me.email} />}
        <ProfileCard />
        {me && <AgeConfirmationCard confirmedAt={me.ageConfirmedAt} />}
        {me && <RankingCard me={me} />}
        <MfaCard />
        <PasswordCard />
      </div>
    </>
  );
}

/* ------------------------------------------------------------ display name */

function ProfileCard() {
  const t = useT();
  const rules = useFormRules();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const form = useForm<{ displayName: string }>({
    resolver: zodResolver(z.object({ displayName: displayNameSchema(t, rules) })),
    values: { displayName: me?.displayName ?? "" },
  });
  const save = useMutation({
    mutationFn: meApi.update,
    onSuccess: (data) => {
      qc.setQueryData(qk.me, data);
      toast.success(t("painel.seguranca.nome-atualizado"));
    },
    onError: (e) => form.setError("displayName", { message: errorText(e) }),
  });

  return (
    <Card>
      <CardHeader icon={<UserRound className="size-5" />} title={t("painel.seguranca.perfil")} description={me ? t("painel.seguranca.conta-criada-em", { email: me.email, createdAt: formatDate(me.createdAt) }) : undefined} />
      <form onSubmit={form.handleSubmit((v) => save.mutate(v))} className="flex flex-col gap-3 sm:flex-row sm:items-start" noValidate>
        <Field className="flex-1" error={form.formState.errors.displayName?.message} hint={t("painel.seguranca.aparece-na-sua-pagina-de-doacao")}>
          <Input aria-label={t("painel.seguranca.nome-de-exibicao")} {...form.register("displayName")} />
        </Field>
        <Button type="submit" variant="secondary" loading={save.isPending}>
          {t("painel.seguranca.salvar")}
        </Button>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------ password */

function PasswordCard() {
  const t = useT();
  const rules = useFormRules();
  const { data: me } = useMe();
  const form = useForm<{ newPassword: string; confirm: string }>({
    resolver: zodResolver(
      z
        .object({ newPassword: passwordSchema(t, rules), confirm: z.string() })
        .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], message: t("painel.seguranca.as-senhas-nao-conferem") }),
    ),
    defaultValues: { newPassword: "", confirm: "" },
  });
  const change = useMutation({
    mutationFn: (v: { newPassword: string }) => meApi.changePassword({ newPassword: v.newPassword }),
    onSuccess: () => {
      form.reset();
      toast.success(t("painel.seguranca.senha-salva-as-outras-sessoes-foram"));
    },
  });

  return (
    <Card>
      <CardHeader
        icon={<KeyRound className="size-5" />}
        title={me?.hasPassword === false ? t("painel.seguranca.criar-senha") : t("painel.seguranca.trocar-senha")}
        description={me?.hasPassword === false ? t("painel.seguranca.voce-entrou-com-o-google-crie") : t("painel.seguranca.vamos-pedir-um-codigo-para-confirmar")}
      />
      <form onSubmit={form.handleSubmit((v) => change.mutate(v))} className="grid gap-4 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2">
          <FormError>{change.error && errorText(change.error)}</FormError>
        </div>
        <Field label={t("painel.seguranca.nova-senha")} htmlFor="np" error={form.formState.errors.newPassword?.message}>
          <Input id="np" type="password" autoComplete="new-password" {...form.register("newPassword")} />
        </Field>
        <Field label={t("painel.seguranca.confirme")} htmlFor="npc" error={form.formState.errors.confirm?.message}>
          <Input id="npc" type="password" autoComplete="new-password" {...form.register("confirm")} />
        </Field>
        <div className="flex justify-end sm:col-span-2">
          <Button type="submit" variant="secondary" loading={change.isPending}>
            {t("painel.seguranca.salvar-senha")}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------ MFA */

function MfaCard() {
  const t = useT();
  const { minLength: codeLength = 0 } = useFormRules().oneTimeCode;
  const qc = useQueryClient();
  const status = useMfaStatus();
  const [setup, setSetup] = useState<TotpSetupResponse | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: qk.me });
    qc.invalidateQueries({ queryKey: qk.activation });
  };

  const onError = (e: Error) => {
    if (isApiError(e, "step-up-required")) return; // the user closed the "confirm it's you" dialog
    toast.error(errorText(e));
  };

  const startTotp = useMutation({
    mutationFn: mfa.startTotp,
    onSuccess: (s) => {
      setCode("");
      setSetup(s);
    },
    onError,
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
      toast.success(t("painel.seguranca.verificacao-por-e-mail-ligada"));
    },
    onError,
  });
  const disable = useMutation({
    mutationFn: mfa.disable,
    onSuccess: () => {
      refresh();
      toast.success(t("painel.seguranca.verificacao-em-duas-etapas-desligada"));
    },
    onError,
    onSettled: () => qc.invalidateQueries({ queryKey: qk.mfa }),
  });
  const regen = useMutation({
    mutationFn: mfa.regenerateRecoveryCodes,
    onSuccess: (r) => {
      setCodes(r.recoveryCodes);
      qc.invalidateQueries({ queryKey: qk.mfa });
    },
    onError,
  });

  if (status.isLoading) return <Skeleton className="h-56 rounded-2xl" />;
  const s = status.data;
  const method = s?.method ?? null;

  return (
    <Card>
      <CardHeader
        icon={<ShieldCheck className="size-5" />}
        title={t("painel.seguranca.verificacao-em-duas-etapas")}
        description={t("painel.seguranca.cada-login-pede-um-codigo-alem")}
        action={method ? <Badge tone="brand">{t("painel.seguranca.ligada")}</Badge> : <Badge tone="warn">{t("painel.seguranca.desligada")}</Badge>}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <MethodOption
          icon={<Smartphone className="size-5" />}
          title={t("painel.seguranca.aplicativo-autenticador")}
          text={t("painel.seguranca.google-authenticator-authy-1password-mais-seguro")}
          active={method === "APP_TOTP"}
          activeInfo={
            method === "APP_TOTP" &&
            t.rich("painel.seguranca.codigos-de-recuperacao-restantes", {
              recoveryCodesRemaining: s?.recoveryCodesRemaining ?? 0,
              link: (c) => (
                <button className="text-brand-300 hover:underline" onClick={() => regen.mutate()} disabled={regen.isPending}>
                  {c}
                </button>
              ),
            })
          }
          onSelect={() => startTotp.mutate()}
          loading={startTotp.isPending}
        />
        <MethodOption
          icon={<Mail className="size-5" />}
          title={t("painel.seguranca.codigo-por-e-mail")}
          text={t("painel.seguranca.um-codigo-de-6-digitos-chega", { codeLength })}
          active={method === "EMAIL_OTP"}
          onSelect={() => enableEmail.mutate()}
          loading={enableEmail.isPending}
        />
      </div>

      {method && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/6 pt-5 text-sm text-ink-400">
          <span>{t("painel.seguranca.ligada-desde", { enabledAt: formatDate(s?.enabledAt) })}</span>
          {s?.canDisable ? (
            <Button variant="danger" size="sm" loading={disable.isPending} onClick={() => disable.mutate()}>
              {t("painel.seguranca.desligar")}
            </Button>
          ) : (
            <span>{t("painel.seguranca.criadores-podem-trocar-de-metodo-mas")}</span>
          )}
        </div>
      )}

      {/* TOTP setup */}
      <Modal open={!!setup} onClose={() => setSetup(null)} title={t("painel.seguranca.configurar-aplicativo")} description={t("painel.seguranca.escaneie-o-qr-code-no-seu")}>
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
              <img src={setup.qrCode} alt={t("painel.seguranca.qr-code-para-o-aplicativo-autenticador")} className="size-48" />
            </div>
            <details className="text-center text-xs text-ink-400">
              <summary className="cursor-pointer hover:text-white">{t("painel.seguranca.nao-consegue-ler-o-qr-code")}</summary>
              <p className="mt-2 font-mono text-sm break-all text-ink-100 select-all">{setup.secret}</p>
            </details>
            <CodeInput value={code} onChange={setCode} autoFocus />
            <FormError>{confirmTotp.error && errorText(confirmTotp.error)}</FormError>
            <Button type="submit" className="w-full" loading={confirmTotp.isPending} disabled={code.length < codeLength}>
              {t("painel.seguranca.ativar")}
            </Button>
          </form>
        )}
      </Modal>

      {/* Recovery codes, shown once */}
      <Modal open={!!codes} onClose={() => setCodes(null)} title={t("painel.seguranca.guarde-seus-codigos-de-recuperacao")} description={t("painel.seguranca.eles-so-aparecem-agora-use-um")}>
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
                  toast.success(t("painel.seguranca.copiado"));
                }}
              >
                <Copy className="size-4" />{" "}{t("painel.seguranca.copiar")}
              </Button>
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(new Blob([codes.join("\n")], { type: "text/plain" }));
                  a.download = t("painel.seguranca.kimpix-codigos-de-recuperacao-txt");
                  a.click();
                }}
              >
                <Download className="size-4" />{" "}{t("painel.seguranca.baixar")}
              </Button>
            </div>
            <Button className="mt-3 w-full" onClick={() => setCodes(null)}>
              {t("painel.seguranca.ja-guardei")}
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
  const t = useT();
  return (
    <div className={`flex flex-col rounded-xl border p-5 ${active ? "border-brand-400/50 bg-brand-400/5" : "border-white/10"}`}>
      <div className="flex items-center gap-3">
        <div className={`grid size-10 place-items-center rounded-xl ${active ? "bg-brand-400 text-ink-950" : "bg-white/5 text-ink-300"}`}>{icon}</div>
        <p className="font-semibold text-white">{title}</p>
      </div>
      <p className="mt-3 flex-1 text-sm text-ink-400">{text}</p>
      {active ? (
        <p className="mt-4 text-xs text-ink-300">{activeInfo ?? t("painel.seguranca.metodo-em-uso")}</p>
      ) : (
        <Button variant="outline" size="sm" className="mt-4 self-start" loading={loading} onClick={onSelect}>
          {t("painel.seguranca.usar-este-metodo")}
        </Button>
      )}
    </div>
  );
}
