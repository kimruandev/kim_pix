"use client";

import { ArrowRight, AudioLines, CheckCircle2, Circle, MonitorPlay, Receipt, ShieldCheck, Sparkles, Store, Wallet } from "lucide-react";
import Link from "next/link";
import { AGE_CONFIRMATION_HREF } from "@/components/account/age-confirmation";
import { EMAIL_CONFIRMATION_HREF } from "@/components/account/email-verification";
import { CopyLink } from "@/components/dashboard/copy-link";
import { PageTitle } from "@/components/dashboard/page-title";
import { LinkButton } from "@/components/ui/button";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { useActivationStatus, useMe, usePlatformInfo, useRecipientMe } from "@/lib/api/queries";
import type { ActivationRequirement, RecipientStatus } from "@/lib/api/types";
import { formatBRL, formatDate, toNumber } from "@/lib/format";
import { useT } from "@/lib/texts/provider";
import type { TextKey } from "@/lib/texts/t";

const statusTones: Record<RecipientStatus, "brand" | "volt" | "warn" | "danger"> = { ACTIVE: "brand", VERIFIED: "volt", SUSPENDED: "warn", REJECTED: "danger" };

/** How each requirement looks. Which ones exist, their order and whether they are done come from the API. */
const steps: Partial<Record<ActivationRequirement, { label: TextKey; href?: string }>> = {
  EMAIL_VERIFIED: { label: "painel.confirmar-e-mail", href: EMAIL_CONFIRMATION_HREF },
  AGE_CONFIRMED: { label: "painel.confirmar-que-tem-18-anos-ou", href: AGE_CONFIRMATION_HREF },
  MFA_ENABLED: { label: "painel.ligar-a-verificacao-em-duas-etapas", href: "/painel/seguranca" },
  PROFILE_DATA: { label: "painel.escolher-endereco-e-aceitar-os-termos" },
};

export default function DashboardHome() {
  const t = useT();
  const { data: me } = useMe();
  const recipient = useRecipientMe();
  const activation = useActivationStatus();
  const { data: info } = usePlatformInfo();

  const r = recipient.data;

  return (
    <>
      <PageTitle title={<>{t("painel.ola", { displayName: me?.displayName })}</>}>
        {r ? t("painel.aqui-esta-um-resumo-da-sua") : t("painel.falta-pouco-para-voce-comecar-a")}
      </PageTitle>

      {recipient.isLoading ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : r ? (
        <Card className="relative overflow-hidden">
          <div className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-brand-400/10 blur-3xl" />
          <CardHeader
            icon={<Store className="size-5" />}
            title={t("painel.sua-pagina-de-doacao")}
            description={t("painel.criada-em", { createdAt: formatDate(r.createdAt) })}
            action={<Badge tone={statusTones[r.status] ?? "brand"}>{t.code("RecipientStatus", r.status)}</Badge>}
          />
          <CopyLink url={r.pageUrl} href={`/doar/${r.slug}`} />
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Stat label={t("painel.doacao-minima")} value={formatBRL(r.minDonationAmount)} />
            <Stat label={t("painel.taxa-por-doacao")} value={info ? `${toNumber(info.feePercentage).toLocaleString("pt-BR")}%` : "—"} />
            <Stat label={t("painel.saque-a-partir-de")} value={info ? formatBRL(info.payoutMinAmount) : "—"} />
          </div>
        </Card>
      ) : (
        <Card className="relative overflow-hidden border-brand-400/20 bg-gradient-to-br from-brand-500/10 via-ink-900 to-volt-600/10">
          <CardHeader
            icon={<Sparkles className="size-5" />}
            title={t("painel.comece-a-receber-doacoes")}
            description={t("painel.ative-seu-perfil-de-criador-para")}
          />
          {activation.data && (
            <ul className="mb-6 space-y-2.5 text-sm">
              {activation.data.requirements.map(({ code, done }) => {
                const step = steps[code];
                return step && <Check key={code} done={done} label={t(step.label)} href={step.href} />;
              })}
            </ul>
          )}
          <LinkButton href="/painel/ativar">
            {t("painel.ativar-minha-pagina")}{" "}<ArrowRight className="size-4" />
          </LinkButton>
        </Card>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <QuickLink href="/painel/seguranca" icon={<ShieldCheck />} title={t("painel.atalho-seguranca")} text={me?.mfaMethod ? t("painel.verificacao-em-duas-etapas-ligada") : t("painel.ligue-a-verificacao-em-duas-etapas")} />
        {r ? (
          <>
            <QuickLink href="/painel/overlay" icon={<MonitorPlay />} title={t("painel.alertas-no-obs")} text={t("painel.gere-a-url-do-overlay-e")} />
            <QuickLink href="/painel/saldo" icon={<Wallet />} title={t("painel.atalho-saldo")} text={t("painel.disponivel-retencao-e-saques")} />
            <QuickLink href="/painel/pagina" icon={<Store />} title={t("painel.personalizar-pagina")} text={t("painel.bio-redes-sociais-e-valor-minimo")} />
            <QuickLink href="/painel/vozes" icon={<AudioLines />} title={t("painel.atalho-vozes")} text={t("painel.quem-pode-ler-as-mensagens-na")} />
            <QuickLink href="/painel/regras" icon={<Receipt />} title={t("painel.regras-e-taxas")} text={t("painel.prazos-exemplos-de-taxa-e-duvidas")} />
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 p-6 md:col-span-2">
            <MonitorPlay className="size-6 text-ink-400" />
            <p className="mt-3 font-semibold text-white">{t("painel.alertas-no-obs")}</p>
            <p className="mt-1 text-sm text-ink-400">{t("painel.ative-sua-pagina-para-gerar-o")}</p>
          </div>
        )}
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/6 bg-ink-950/60 p-4">
      <p className="text-xs text-ink-400">{label}</p>
      <p className="mt-1 font-display text-xl font-bold text-white">{value}</p>
    </div>
  );
}

function Check({ done, label, href }: { done: boolean; label: string; href?: string }) {
  const content = (
    <span className="flex items-center gap-2.5">
      {done ? <CheckCircle2 className="size-5 text-brand-300" /> : <Circle className="size-5 text-ink-600" />}
      <span className={done ? "text-ink-400 line-through" : "text-ink-100"}>{label}</span>
    </span>
  );
  return <li>{href && !done ? <Link href={href} className="hover:text-brand-300">{content}</Link> : content}</li>;
}

function QuickLink({ href, icon, title, text }: { href: string; icon: React.ReactNode; title: string; text: string }) {
  return (
    <Link href={href} className="group rounded-2xl border border-white/8 bg-ink-900/80 p-6 transition hover:border-brand-400/30">
      <div className="grid size-10 place-items-center rounded-xl bg-white/5 text-brand-300 [&_svg]:size-5">{icon}</div>
      <p className="mt-4 flex items-center gap-1 font-semibold text-white">
        {title} <ArrowRight className="size-4 opacity-0 transition group-hover:translate-x-1 group-hover:opacity-100" />
      </p>
      <p className="mt-1 text-sm text-ink-400">{text}</p>
    </Link>
  );
}
