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
import { errorText } from "@/lib/api/client";
import { useT } from "@/lib/texts/provider";

export default function BalancePage() {
  return (
    <RequireRecipient>
      <Balance />
    </RequireRecipient>
  );
}

function Balance() {
  const t = useT();
  const { data: b, error } = useBalance();
  if (!b) return error ? <FormError>{errorText(error)}</FormError> : <Skeleton className="h-96 rounded-2xl" />;
  const negative = b.negative;

  return (
    <>
      <PageTitle
        title={t("painel.saldo.saldo")}
        action={
          <LinkButton href="/painel/saques">
            {t("painel.saldo.sacar")}{" "}<ArrowRight className="size-4" />
          </LinkButton>
        }
      >
        {t("painel.saldo.o-que-ja-e-seu-e")}
      </PageTitle>

      <div className="grid gap-4 md:grid-cols-3">
        <Amount label={t("painel.saldo.disponivel")} value={b.available} tone={negative ? "text-red-300" : "text-brand-300"}>
          {negative ? t("painel.saldo.um-doador-contestou-um-pix-as") : t("painel.saldo.pode-ser-sacado-agora")}
        </Amount>
        <Amount label={t("painel.saldo.em-retencao")} value={b.held}>
          {t("painel.saldo.doacoes-pagas-que-ainda-vao-ser")}
        </Amount>
        <Amount label={t("painel.saldo.em-saque")} value={b.payoutPending}>
          {t("painel.saldo.reservado-para-saques-em-andamento-com")}
        </Amount>
      </div>

      {toNumber(b.retained) > 0 && (
        <Card className="mt-6 border-amber-400/25 bg-amber-400/5">
          <CardHeader title={t("painel.saldo.retidos", { retained: formatBRL(b.retained) })} />
          <p className="text-sm text-ink-300">
            {t("painel.saldo.sao-doacoes-que-deviam-voltar-aos")}
          </p>
          <LinkButton href="/painel/verificacao" variant="outline" size="sm" className="mt-4">
            {t("painel.saldo.ver-verificacao-de-identidade")}
          </LinkButton>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader
          icon={b.retention.trusted ? <PartyPopper className="size-5" /> : <CalendarClock className="size-5" />}
          title={b.retention.trusted ? t("painel.saldo.parabens-sua-conta-e-confiavel") : t("painel.saldo.como-funciona-a-retencao")}
        />
        <p className="text-sm text-ink-300">
          {t.rich(b.retention.trusted ? "painel.saldo.seu-prazo-e-menor-cada" : "painel.saldo.doacao-paga-agora-fica-disponivel-para", {
            hours: b.retention.hours,
            strong: (c) => <strong className="text-white">{c}</strong>,
          })}
        </p>
      </Card>

      <Card className="mt-6">
        <CardHeader icon={<Wallet className="size-5" />} title={t("painel.saldo.proximas-liberacoes")} />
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
          <p className="text-sm text-ink-400">{t("painel.saldo.nenhuma-doacao-na-retencao-agora")}</p>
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
