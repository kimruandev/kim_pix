"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Scale } from "lucide-react";
import { toast } from "sonner";
import { PageTitle } from "@/components/dashboard/page-title";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { admin } from "@/lib/api/endpoints";
import { qk, useLedger, useReconciliations } from "@/lib/api/queries";
import type { LedgerReconciliation } from "@/lib/api/types";
import { formatBRL, formatDateTime } from "@/lib/format";
import { errorText } from "@/lib/api/client";
import { useT } from "@/lib/texts/provider";

export default function AdminLedgerPage() {
  const t = useT();
  const qc = useQueryClient();
  const ledger = useLedger();
  const reconciliations = useReconciliations();
  const reconcile = useMutation({
    mutationFn: admin.reconcile,
    onSuccess: (r) => {
      if (r.status === "MATCHED") toast.success(t("painel.admin.financeiro.conferido-o-banco-e-o-livro"));
      else toast.error(t("painel.admin.financeiro.diferenca-de-entre-o-banco-e", { difference: formatBRL(r.difference) }));
      qc.invalidateQueries({ queryKey: qk.ledger });
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const l = ledger.data;
  return (
    <>
      <PageTitle
        title={t("painel.admin.financeiro.livro-caixa")}
        action={
          <Button onClick={() => reconcile.mutate()} loading={reconcile.isPending}>
            <RefreshCw className="size-4" />{" "}{t("painel.admin.financeiro.conferir-agora")}
          </Button>
        }
      >
        {t("painel.admin.financeiro.onde-esta-o-dinheiro-da-plataforma")}
      </PageTitle>

      {ledger.error && <FormError>{errorText(ledger.error)}</FormError>}
      {ledger.isLoading && <Skeleton className="h-80 rounded-2xl" />}
      {l && (
        <div className="space-y-6">
          <Card className="flex flex-wrap items-center justify-between gap-4">
            <p className="flex items-center gap-3 text-sm text-ink-300">
              <Scale className="size-5 text-brand-300" />{" "}{t("painel.admin.financeiro.debitos-e-creditos-do-livro-caixa")}
            </p>
            {l.balanced ? <Badge tone="brand">{t("painel.admin.financeiro.fecham")}</Badge> : <Badge tone="danger">{t("painel.admin.financeiro.nao-fecham")}</Badge>}
          </Card>
          <div className="grid gap-6 md:grid-cols-2">
            <Balances
              title={t("painel.admin.financeiro.plataforma")}
              rows={[
                [t("painel.admin.financeiro.caixa"), l.platform.cash],
                [t("painel.admin.financeiro.receita-de-taxas"), l.platform.feeRevenue],
                [t("painel.admin.financeiro.tarifas-do-banco"), l.platform.providerFeeExpense],
                [t("painel.admin.financeiro.perdas"), l.platform.lossExpense],
                [t("painel.admin.financeiro.devolucoes-a-pagar"), l.platform.refundsPayable],
              ]}
            />
            <Balances
              title={t("painel.admin.financeiro.criadores")}
              rows={[
                [t("painel.admin.financeiro.disponivel"), l.recipients.available],
                [t("painel.admin.financeiro.em-retencao"), l.recipients.held],
                [t("painel.admin.financeiro.em-saque"), l.recipients.payoutPending],
                [t("painel.admin.financeiro.retido-devolucao-recusada"), l.recipients.retained],
              ]}
            />
          </div>
        </div>
      )}

      <Card className="mt-6">
        <CardHeader title={t("painel.admin.financeiro.conferencias-com-o-banco")} description={t("painel.admin.financeiro.o-saldo-do-banco-comparado-com")} />
        {reconciliations.error ? (
          <FormError>{errorText(reconciliations.error)}</FormError>
        ) : !reconciliations.data ? (
          <Skeleton className="h-32" />
        ) : reconciliations.data.length ? (
          <ReconciliationTable items={reconciliations.data} />
        ) : (
          <p className="text-sm text-ink-400">{t("painel.admin.financeiro.nenhuma-conferencia-ainda")}</p>
        )}
      </Card>
    </>
  );
}

function Balances({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <Card>
      <CardHeader title={title} />
      <dl className="space-y-2.5 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-ink-400">{label}</dt>
            <dd className="font-semibold text-white">{formatBRL(value)}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function ReconciliationTable({ items }: { items: LedgerReconciliation[] }) {
  const t = useT();
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-xl text-sm">
        <thead>
          <tr className="text-left text-xs text-ink-400">
            {[t("painel.admin.financeiro.quando"), t("painel.admin.financeiro.banco"), t("painel.admin.financeiro.livro"), t("painel.admin.financeiro.diferenca"), t("painel.admin.financeiro.resultado")].map((h) => (
              <th key={h} className="pb-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/6">
          {items.map((r) => (
            <tr key={r.id}>
              <td className="py-3 text-ink-300">
                {formatDateTime(r.checkedAt)}
                <span className="block text-xs text-ink-400">{t.code("LedgerReconciliationTrigger", r.trigger)}</span>
              </td>
              <td className="py-3 text-white">{formatBRL(r.bankBalance)}</td>
              <td className="py-3 text-white">{formatBRL(r.ledgerBalance)}</td>
              <td className="py-3 text-white">{formatBRL(r.difference)}</td>
              <td className="py-3"><Badge tone={r.status === "MATCHED" ? "brand" : "danger"}>{t.code("LedgerReconciliationStatus", r.status)}</Badge></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
