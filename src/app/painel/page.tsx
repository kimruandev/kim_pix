"use client";

import { ArrowRight, AudioLines, CheckCircle2, Circle, MonitorPlay, Receipt, ShieldCheck, Sparkles, Store, Wallet } from "lucide-react";
import Link from "next/link";
import { AGE_CONFIRMATION_HREF } from "@/components/account/age-confirmation";
import { EMAIL_CONFIRMATION_HREF } from "@/components/account/email-verification";
import { CopyLink } from "@/components/dashboard/copy-link";
import { PageTitle } from "@/components/dashboard/page-title";
import { LinkButton } from "@/components/ui/button";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { useAgeConfirmation } from "@/lib/age-confirmation";
import { useActivationStatus, useMe, usePlatformInfo, useRecipientMe } from "@/lib/api/queries";
import { formatBRL, formatDate, toNumber } from "@/lib/format";

const statusLabels: Record<string, { label: string; tone: "brand" | "volt" | "warn" | "danger" }> = {
  ACTIVE: { label: "Ativo · recebendo", tone: "brand" },
  VERIFIED: { label: "Verificado · recebe e saca", tone: "volt" },
  SUSPENDED: { label: "Suspenso", tone: "warn" },
  REJECTED: { label: "Reprovado", tone: "danger" },
};

export default function DashboardHome() {
  const { data: me } = useMe();
  const recipient = useRecipientMe();
  const activation = useActivationStatus();
  const { data: info } = usePlatformInfo();
  const age = useAgeConfirmation(me?.id);

  const r = recipient.data;
  const status = r ? (statusLabels[r.status] ?? { label: r.status, tone: "brand" as const }) : null;

  return (
    <>
      <PageTitle title={<>Olá, {me?.displayName} 👋</>}>
        {r ? "Aqui está um resumo da sua página." : "Falta pouco para você começar a receber doações."}
      </PageTitle>

      {recipient.isLoading ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : r ? (
        <Card className="relative overflow-hidden">
          <div className="absolute -top-24 -right-24 size-64 rounded-full bg-brand-400/10 blur-3xl" />
          <CardHeader
            icon={<Store className="size-5" />}
            title="Sua página de doação"
            description={`Criada em ${formatDate(r.createdAt)}`}
            action={status && <Badge tone={status.tone}>{status.label}</Badge>}
          />
          <CopyLink url={r.pageUrl} href={`/doar/${r.slug}`} />
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Stat label="Doação mínima" value={formatBRL(r.minDonationAmount)} />
            <Stat label="Taxa por doação" value={info ? `${toNumber(info.feePercentage).toLocaleString("pt-BR")}%` : "—"} />
            <Stat label="Saque a partir de" value={info ? formatBRL(info.payoutMinAmount) : "—"} />
          </div>
        </Card>
      ) : (
        <Card className="relative overflow-hidden border-brand-400/20 bg-gradient-to-br from-brand-500/10 via-ink-900 to-volt-600/10">
          <CardHeader
            icon={<Sparkles className="size-5" />}
            title="Comece a receber doações"
            description="Ative seu perfil de criador para ter sua página e receber Pix com alertas."
          />
          {activation.data && (
            <ul className="mb-6 space-y-2.5 text-sm">
              <Check done={activation.data.emailVerified} label="Confirmar e-mail" href={EMAIL_CONFIRMATION_HREF} />
              <Check done={age.confirmed} label="Confirmar que tem 18 anos ou mais" href={AGE_CONFIRMATION_HREF} />
              <Check done={activation.data.mfaEnabled} label="Ligar a verificação em duas etapas" href="/painel/seguranca" />
              <Check done={false} label="Escolher endereço e aceitar os termos" />
            </ul>
          )}
          <LinkButton href="/painel/ativar">
            Ativar minha página <ArrowRight className="size-4" />
          </LinkButton>
        </Card>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <QuickLink href="/painel/seguranca" icon={<ShieldCheck />} title="Segurança" text={me?.mfaMethod ? "Verificação em duas etapas ligada" : "Ligue a verificação em duas etapas"} />
        {r ? (
          <>
            <QuickLink href="/painel/overlay" icon={<MonitorPlay />} title="Alertas no OBS" text="Gere a URL do overlay e teste" />
            <QuickLink href="/painel/saldo" icon={<Wallet />} title="Saldo" text="Disponível, retenção e saques" />
            <QuickLink href="/painel/pagina" icon={<Store />} title="Personalizar página" text="Bio, redes sociais e valor mínimo" />
            <QuickLink href="/painel/vozes" icon={<AudioLines />} title="Vozes" text="Quem pode ler as mensagens na live" />
            <QuickLink href="/painel/regras" icon={<Receipt />} title="Regras e taxas" text="Prazos, exemplos de taxa e dúvidas" />
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 p-6 md:col-span-2">
            <MonitorPlay className="size-6 text-ink-400" />
            <p className="mt-3 font-semibold text-white">Alertas no OBS</p>
            <p className="mt-1 text-sm text-ink-400">Ative sua página para gerar o endereço dos alertas e colocar na sua live.</p>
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
