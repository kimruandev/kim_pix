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

const isOpen = (p: PayoutView) => p.status === "REQUESTED" || p.status === "PROCESSING";

export default function PayoutsPage() {
  return (
    <RequireRecipient>
      <Payouts />
    </RequireRecipient>
  );
}

function Payouts() {
  const { data: p, error } = usePayouts();
  const [requestedId, setRequestedId] = useState<string | null>(null);
  if (!p) return error ? <FormError>{error.message}</FormError> : <Skeleton className="h-96 rounded-2xl" />;

  // The one just requested, or one still open from before (another tab, or a reload).
  const followedId = requestedId ?? p.payouts.find(isOpen)?.id ?? null;

  return (
    <>
      <PageTitle title="Saques">
        Disponível: <strong className={toNumber(p.available) < 0 ? "text-red-300" : "text-white"}>{formatBRL(p.available)}</strong>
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
  const items: Record<PayoutBlocker, ReactNode> = {
    RECIPIENT_NOT_VERIFIED: (
      <Blocker text="Verificar sua identidade." action={<LinkButton size="sm" href="/painel/verificacao">Verificar</LinkButton>}>
        {p.verificationDeadline && `Prazo: ${formatDateTime(p.verificationDeadline)}. Depois disso, as doações voltam aos doadores.`}
      </Blocker>
    ),
    RECIPIENT_NOT_ELIGIBLE: <Blocker text="Sua conta não pode sacar.">Ela está suspensa ou reprovada. Fale com o suporte.</Blocker>,
    PIX_KEY_MISSING: <Blocker text="Cadastrar uma chave Pix." action={<LinkButton size="sm" href="#chave-pix">Cadastrar</LinkButton>} />,
    PIX_KEY_COOLDOWN: <Blocker text="Esperar o prazo da troca de chave.">{p.payoutsBlockedUntil && `Os saques voltam em ${formatDateTime(p.payoutsBlockedUntil)}.`}</Blocker>,
    NEGATIVE_BALANCE: <Blocker text="Cobrir o saldo negativo.">Um doador contestou um Pix; as próximas doações cobrem esse valor.</Blocker>,
    INSUFFICIENT_BALANCE: (
      <Blocker text="Ter saldo disponível suficiente." action={<LinkButton size="sm" variant="outline" href="/painel/saldo">Ver saldo</LinkButton>}>
        O saque mínimo é {formatBRL(p.minAmount)}
        {toNumber(p.nextFee) > 0 && `, mais a taxa de ${formatBRL(p.nextFee)}`}.
      </Blocker>
    ),
  };
  return (
    <Card>
      <CardHeader icon={<ListChecks className="size-5" />} title="O que falta para sacar" />
      <ul className="divide-y divide-white/6">
        {p.blockers.map((b) => (
          <li key={b} className="py-3.5 first:pt-0 last:pb-0">
            {items[b] ?? <Blocker text="Há uma pendência na sua conta.">Fale com o suporte.</Blocker>}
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

const failureReasons: Record<string, string> = {
  "pix-key-not-found": "a chave Pix não existe mais no banco",
  "pix-key-changed": "a chave Pix foi trocada antes do envio",
  "recipient-not-eligible": "sua conta não podia sacar naquele momento",
  "bank-rejected": "o banco recusou a transferência",
};
const failureText = (p: PayoutView) => `${failureReasons[p.failureReason ?? ""] ?? "não foi possível concluir a transferência"}. O valor e a taxa voltaram ao seu saldo.`;

const statuses: Record<PayoutView["status"], { label: string; tone: "brand" | "volt" | "warn" | "danger" }> = {
  REQUESTED: { label: "pedido", tone: "volt" },
  PROCESSING: { label: "enviado ao banco", tone: "volt" },
  PAID: { label: "pago", tone: "brand" },
  FAILED: { label: "recusado", tone: "danger" },
  CANCELED: { label: "cancelado", tone: "warn" },
};

function PayoutStatus({ id }: { id: string }) {
  const qc = useQueryClient();
  const { data: info } = usePlatformInfo();
  const { data: p, refetch } = usePayout(id);
  const done = !!p && !isOpen(p);

  // Paid or refused: the balance, the free payouts and the history changed.
  useEffect(() => {
    if (!done) return;
    qc.invalidateQueries({ queryKey: qk.payouts, exact: true });
    qc.invalidateQueries({ queryKey: qk.balance });
  }, [done, qc]);

  const refuse = useMutation({
    mutationFn: () => simulator.failTransfer(id),
    onError: (e) => toast.error(e.message),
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
              ? `Saque de ${formatBRL(p.amount)} pago!`
              : done
                ? `Saque de ${formatBRL(p.amount)} não concluído`
                : `Saque de ${formatBRL(p.amount)} em andamento`}
          </p>
          <p className="mt-0.5 text-ink-400">
            {p.status === "PAID"
              ? `O dinheiro está na chave ${p.pixKey.maskedKey}.`
              : done
                ? `Motivo: ${failureText(p)}`
                : `Para a chave ${p.pixKey.maskedKey}. Costuma levar alguns segundos.`}
          </p>
          {info?.testMode && p.status === "PROCESSING" && (
            <Button size="sm" variant="secondary" className="mt-3" loading={refuse.isPending} onClick={() => refuse.mutate()}>
              <FlaskConical className="size-3.5" /> Simular recusa do banco
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function History({ payouts }: { payouts: PayoutView[] }) {
  return (
    <Card>
      <CardHeader title="Histórico" description="Os saques mais recentes." />
      {payouts.length ? (
        <ul className="divide-y divide-white/6 text-sm">
          {payouts.map((p) => (
            <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="font-semibold text-white">
                  {formatBRL(p.amount)} {toNumber(p.fee) > 0 && <span className="font-normal text-ink-400">+ taxa {formatBRL(p.fee)}</span>}
                </p>
                <p className="text-xs text-ink-400">
                  {formatDateTime(p.requestedAt)} · {p.pixKey.maskedKey}
                </p>
                {p.endToEndId && <p className="mt-0.5 font-mono text-xs break-all text-ink-400">{p.endToEndId}</p>}
                {(p.status === "FAILED" || p.status === "CANCELED") && <p className="mt-1 text-xs text-ink-300">Motivo: {failureText(p)}</p>}
              </div>
              <Badge tone={statuses[p.status].tone}>{statuses[p.status].label}</Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-400">Nenhum saque ainda.</p>
      )}
    </Card>
  );
}
