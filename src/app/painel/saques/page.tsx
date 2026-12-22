"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FlaskConical, ListChecks, Loader2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { PageTitle } from "@/components/dashboard/page-title";
import { RequireRecipient } from "@/components/dashboard/require-recipient";
import { Button, LinkButton } from "@/components/ui/button";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { PayoutForm } from "@/components/wallet/payout-form";
import { PixKeyCard } from "@/components/wallet/pix-key-card";
import { simulator } from "@/lib/api/endpoints";
import { qk, usePayout, usePayouts, usePlatformInfo } from "@/lib/api/queries";
import type { PayoutBlocker, PayoutsResponse, PayoutView } from "@/lib/api/types";
import { formatBRL, formatDateTime, toNumber } from "@/lib/format";
import { useT } from "@/lib/texts/provider";
import { errorText } from "@/lib/api/client";
import type { T } from "@/lib/texts/t";

export default function PayoutsPage() {
  return (
    <RequireRecipient>
      <Payouts />
    </RequireRecipient>
  );
}

function Payouts() {
  const t = useT();
  const { data: p, error } = usePayouts();
  const [requestedId, setRequestedId] = useState<string | null>(null);
  if (!p) return error ? <FormError>{errorText(error)}</FormError> : <Skeleton className="h-96 rounded-2xl" />;

  // The one just requested, or one still open from before (another tab, or a reload).
  const followedId = requestedId ?? p.payouts.find((x) => !x.finished)?.id ?? null;

  return (
    <>
      <PageTitle title={t("painel.saques.saques")}>
        {t.rich("painel.saques.disponivel", { available: formatBRL(p.available), strong: (c) => <strong className={p.blockers.includes("NEGATIVE_BALANCE") ? "text-red-300" : "text-white"}>{c}</strong> })}
      </PageTitle>
      <div className="space-y-6">
        {followedId && <PayoutStatus key={followedId} id={followedId} />}
        {p.canWithdraw ? <PayoutForm p={p} onRequested={(x) => setRequestedId(x.id)} /> : <Blockers p={p} />}
        <PixKeyCard />
        <History payouts={p.payouts} />
      </div>
    </>
  );
}

/* ------------------------------------------------------------ what is missing */

function Blockers({ p }: { p: PayoutsResponse }) {
  const t = useT();
  const values: Partial<Record<PayoutBlocker, Record<string, string>>> = {
    PIX_KEY_COOLDOWN: { payoutsBlockedUntil: formatDateTime(p.payoutsBlockedUntil) },
    INSUFFICIENT_BALANCE: { minAmount: formatBRL(p.minAmount), nextFee: formatBRL(p.nextFee), hasFee: toNumber(p.nextFee) > 0 ? "yes" : "no" },
  };
  const actions: Partial<Record<PayoutBlocker, ReactNode>> = {
    RECIPIENT_NOT_VERIFIED: <LinkButton size="sm" href="/painel/verificacao">{t("painel.saques.verificar")}</LinkButton>,
    PIX_KEY_MISSING: <LinkButton size="sm" href="#chave-pix">{t("painel.saques.cadastrar")}</LinkButton>,
    INSUFFICIENT_BALANCE: <LinkButton size="sm" variant="outline" href="/painel/saldo">{t("painel.saques.ver-saldo")}</LinkButton>,
  };
  return (
    <Card>
      <CardHeader icon={<ListChecks className="size-5" />} title={t("painel.saques.o-que-falta-para-sacar")} />
      <ul className="divide-y divide-white/6">
        {p.blockers.map((b) => (
          <li key={b} className="py-3.5 first:pt-0 last:pb-0">
            <Blocker text={t.code("PayoutBlocker", `${b}.title`)} action={actions[b]}>
              {t.code("PayoutBlocker", `${b}.description`, values[b])}
              {b === "RECIPIENT_NOT_VERIFIED" &&
                p.verificationDeadline &&
                ` ${t("painel.saques.prazo-depois-disso-as-doacoes-voltam", { verificationDeadline: formatDateTime(p.verificationDeadline) })}`}
            </Blocker>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Blocker({ text, action, children }: { text: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-semibold text-white">{text}</p>
        {children && <p className="mt-0.5 text-sm text-ink-400">{children}</p>}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------ status and history */

const failureText = (t: T, p: PayoutView) => t("painel.saques.motivo", { reason: t.code("PayoutFailureReason", p.failureReason ?? "UNKNOWN") });

const tones: Record<PayoutView["status"], "brand" | "volt" | "warn" | "danger"> = {
  REQUESTED: "volt",
  PROCESSING: "volt",
  PAID: "brand",
  FAILED: "danger",
  CANCELED: "warn",
};

function PayoutStatus({ id }: { id: string }) {
  const t = useT();
  const qc = useQueryClient();
  const { data: info } = usePlatformInfo();
  const { data: p, refetch } = usePayout(id);
  const done = !!p?.finished;

  // Paid or refused: the balance, the free payouts and the history changed.
  useEffect(() => {
    if (!done) return;
    qc.invalidateQueries({ queryKey: qk.payouts, exact: true });
    qc.invalidateQueries({ queryKey: qk.balance });
  }, [done, qc]);

  const refuse = useMutation({
    mutationFn: () => simulator.failTransfer(id),
    onError: (e) => toast.error(errorText(e)),
    onSettled: () => refetch(),
  });

  if (!p) return null;
  return (
    <Card className="border-brand-400/25" role="status">
      <div className="flex items-start gap-3">
        {!done && <Loader2 className="mt-1 size-5 shrink-0 animate-spin text-brand-300" />}
        <div className="text-sm">
          <p className="font-semibold text-white">
            {p.status === "PAID"
              ? t("painel.saques.saque-de-pago", { amount: formatBRL(p.amount) })
              : done
                ? t("painel.saques.saque-de-nao-concluido", { amount: formatBRL(p.amount) })
                : t("painel.saques.saque-de-em-andamento", { amount: formatBRL(p.amount) })}
          </p>
          <p className="mt-0.5 text-ink-400">
            {p.status === "PAID"
              ? t("painel.saques.o-dinheiro-esta-na-chave", { maskedKey: p.pixKey.maskedKey })
              : done
                ? failureText(t, p)
                : t("painel.saques.para-a-chave-costuma-levar-alguns", { maskedKey: p.pixKey.maskedKey })}
          </p>
          {info?.testMode && p.status === "PROCESSING" && (
            <Button size="sm" variant="secondary" className="mt-3" loading={refuse.isPending} onClick={() => refuse.mutate()}>
              <FlaskConical className="size-3.5" />{" "}{t("painel.saques.simular-recusa-do-banco")}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function History({ payouts }: { payouts: PayoutView[] }) {
  const t = useT();
  return (
    <Card>
      <CardHeader title={t("painel.saques.historico")} description={t("painel.saques.os-saques-mais-recentes")} />
      {payouts.length ? (
        <ul className="divide-y divide-white/6 text-sm">
          {payouts.map((p) => (
            <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="font-semibold text-white">
                  {formatBRL(p.amount)} {toNumber(p.fee) > 0 && <span className="font-normal text-ink-400">{t("painel.saques.taxa", { fee: formatBRL(p.fee) })}</span>}
                </p>
                <p className="text-xs text-ink-400">
                  {formatDateTime(p.requestedAt)} · {p.pixKey.maskedKey}
                </p>
                {p.endToEndId && <p className="mt-0.5 font-mono text-xs break-all text-ink-400">{p.endToEndId}</p>}
                {(p.status === "FAILED" || p.status === "CANCELED") && <p className="mt-1 text-xs text-ink-300">{failureText(t, p)}</p>}
              </div>
              <Badge tone={tones[p.status]}>{t.code("PayoutStatus", p.status)}</Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-400">{t("painel.saques.nenhum-saque-ainda")}</p>
      )}
    </Card>
  );
}
