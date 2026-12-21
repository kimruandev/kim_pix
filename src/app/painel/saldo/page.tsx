"use client";

import { ArrowRight, CalendarClock, PartyPopper, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { PageTitle } from "@/components/dashboard/page-title";
import { RequireRecipient } from "@/components/dashboard/require-recipient";
import { LinkButton } from "@/components/ui/button";
import { Card, CardHeader, Skeleton } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { useBalance } from "@/lib/api/queries";
import { formatBRL, formatDateTime, toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function BalancePage() {
  return (
    <RequireRecipient>
      <Balance />
    </RequireRecipient>
  );
}

function Balance() {
  const { data: b, error } = useBalance();
  if (!b) return error ? <FormError>{error.message}</FormError> : <Skeleton className="h-96 rounded-2xl" />;
  const negative = toNumber(b.available) < 0;

  return (
    <>
      <PageTitle
        title="Saldo"
        action={
          <LinkButton href="/painel/saques">
            Sacar <ArrowRight className="size-4" />
          </LinkButton>
        }
      >
        O que já é seu e o que ainda está na retenção.
      </PageTitle>

      <div className="grid gap-4 md:grid-cols-3">
        <Amount label="Disponível" value={b.available} tone={negative ? "text-red-300" : "text-brand-300"}>
          {negative ? "Um doador contestou um Pix; as próximas doações cobrem esse valor." : "Pode ser sacado agora."}
        </Amount>
        <Amount label="Em retenção" value={b.held}>
          Doações pagas que ainda vão ser liberadas.
        </Amount>
        <Amount label="Em saque" value={b.payoutPending}>
          Reservado para saques em andamento, com a taxa.
        </Amount>
      </div>

      {toNumber(b.retained) > 0 && (
        <Card className="mt-6 border-amber-400/25 bg-amber-400/5">
          <CardHeader title={`${formatBRL(b.retained)} retidos`} />
          <p className="text-sm text-ink-300">
            São doações que deviam voltar aos doadores, mas o banco recusou a devolução. Esse valor só vem para você se a sua identidade for
            verificada, com a taxa cobrada de novo.
          </p>
          <LinkButton href="/painel/verificacao" variant="outline" size="sm" className="mt-4">
            Ver verificação de identidade
          </LinkButton>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader
          icon={b.retention.trusted ? <PartyPopper className="size-5" /> : <CalendarClock className="size-5" />}
          title={b.retention.trusted ? "Parabéns, sua conta é confiável!" : "Como funciona a retenção"}
        />
        <p className="text-sm text-ink-300">
          {b.retention.trusted ? "Seu prazo é menor: cada" : "Cada"} doação paga agora fica disponível para saque depois de{" "}
          <strong className="text-white">{b.retention.hours} horas</strong>. Esse tempo cobre contestações feitas no banco de quem doou.
        </p>
      </Card>

      <Card className="mt-6">
        <CardHeader icon={<Wallet className="size-5" />} title="Próximas liberações" />
        {b.upcomingReleases.length ? (
          <ul className="divide-y divide-white/6 text-sm">
            {b.upcomingReleases.map((u, i) => (
              <li key={`${u.releaseAt}-${i}`} className="flex justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <span className="text-ink-400">{formatDateTime(u.releaseAt)}</span>
                <span className="font-semibold text-white">{formatBRL(u.amount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-400">Nenhuma doação na retenção agora.</p>
        )}
      </Card>
    </>
  );
}

function Amount({ label, value, tone = "text-white", children }: { label: string; value: string; tone?: string; children: ReactNode }) {
  return (
    <Card>
      <p className="text-sm text-ink-400">{label}</p>
      <p className={cn("mt-1 font-display text-3xl font-extrabold", tone)}>{formatBRL(value)}</p>
      <p className="mt-2 text-xs text-ink-400">{children}</p>
    </Card>
  );
}
