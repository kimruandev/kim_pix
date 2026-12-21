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

export default function AdminLedgerPage() {
  const qc = useQueryClient();
  const ledger = useLedger();
  const reconciliations = useReconciliations();
  const reconcile = useMutation({
    mutationFn: admin.reconcile,
    onSuccess: (r) => {
      if (r.status === "MATCHED") toast.success("Conferido: o banco e o livro-caixa batem.");
      else toast.error(`Diferença de ${formatBRL(r.difference)} entre o banco e o livro-caixa.`);
      qc.invalidateQueries({ queryKey: qk.ledger });
    },
    onError: (e) => toast.error(e.message),
  });

  const l = ledger.data;
  return (
    <>
      <PageTitle
        title="Livro-caixa"
        action={
          <Button onClick={() => reconcile.mutate()} loading={reconcile.isPending}>
            <RefreshCw className="size-4" /> Conferir agora
          </Button>
        }
      >
        Onde está o dinheiro da plataforma e dos criadores.
      </PageTitle>

      {ledger.error && <FormError>{ledger.error.message}</FormError>}
      {ledger.isLoading && <Skeleton className="h-80 rounded-2xl" />}
      {l && (
        <div className="space-y-6">
          <Card className="flex flex-wrap items-center justify-between gap-4">
            <p className="flex items-center gap-3 text-sm text-ink-300">
              <Scale className="size-5 text-brand-300" /> Débitos e créditos do livro-caixa
            </p>
            {l.balanced ? <Badge tone="brand">fecham</Badge> : <Badge tone="danger">não fecham</Badge>}
          </Card>
          <div className="grid gap-6 md:grid-cols-2">
            <Balances
              title="Plataforma"
              rows={[
                ["Caixa", l.platform.cash],
                ["Receita de taxas", l.platform.feeRevenue],
                ["Tarifas do banco", l.platform.providerFeeExpense],
                ["Perdas", l.platform.lossExpense],
                ["Devoluções a pagar", l.platform.refundsPayable],
              ]}
            />
            <Balances
              title="Criadores"
              rows={[
                ["Disponível", l.recipients.available],
                ["Em retenção", l.recipients.held],
                ["Em saque", l.recipients.payoutPending],
                ["Retido (devolução recusada)", l.recipients.retained],
              ]}
            />
          </div>
        </div>
      )}

      <Card className="mt-6">
        <CardHeader title="Conferências com o banco" description="O saldo do banco comparado com o caixa do livro." />
        {reconciliations.error ? (
          <FormError>{reconciliations.error.message}</FormError>
        ) : !reconciliations.data ? (
          <Skeleton className="h-32" />
        ) : reconciliations.data.length ? (
          <ReconciliationTable items={reconciliations.data} />
        ) : (
          <p className="text-sm text-ink-400">Nenhuma conferência ainda.</p>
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
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-xl text-sm">
        <thead>
          <tr className="text-left text-xs text-ink-400">
            {["Quando", "Banco", "Livro", "Diferença", "Resultado"].map((h) => (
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
                <span className="block text-xs text-ink-400">{r.trigger === "MANUAL" ? "manual" : "automática"}</span>
              </td>
              <td className="py-3 text-white">{formatBRL(r.bankBalance)}</td>
              <td className="py-3 text-white">{formatBRL(r.ledgerBalance)}</td>
              <td className="py-3 text-white">{formatBRL(r.difference)}</td>
              <td className="py-3">{r.status === "MATCHED" ? <Badge tone="brand">bate</Badge> : <Badge tone="danger">diferente</Badge>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
