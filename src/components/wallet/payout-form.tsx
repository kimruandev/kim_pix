"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Banknote } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, FormError, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { isApiError } from "@/lib/api/client";
import { wallet } from "@/lib/api/endpoints";
import { qk } from "@/lib/api/queries";
import type { PayoutsResponse, PayoutView } from "@/lib/api/types";
import { formatBRL, toMoney, toNumber } from "@/lib/format";

/** The request may have reached the backend without an answer, so the next try must be the same request. */
const outcomeUnknown = (e: Error) => !isApiError(e) || e.status >= 500 || e.code === "step-up-required";

export function PayoutForm({ p, onRequested }: { p: PayoutsResponse; onRequested: (payout: PayoutView) => void }) {
  const qc = useQueryClient();
  const [amount, setAmount] = useState("");
  const [confirming, setConfirming] = useState(false);
  /** Idempotency-Key of the current request: the same after a step-up or a network failure, so it never pays twice. */
  const request = useRef<{ amount: string; key: string } | null>(null);

  const value = toNumber(amount);
  const money = toMoney(value);
  const outOfRange = value < toNumber(p.minAmount) || value > toNumber(p.maxAmount);

  const withdraw = useMutation({
    mutationFn: (total: string) => {
      if (request.current?.amount !== total) request.current = { amount: total, key: crypto.randomUUID() };
      return wallet.requestPayout(total, request.current.key);
    },
    onSuccess: (payout) => {
      request.current = null;
      setConfirming(false);
      setAmount("");
      onRequested(payout);
    },
    onError: (e) => {
      if (!outcomeUnknown(e)) request.current = null;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: qk.payouts });
      qc.invalidateQueries({ queryKey: qk.balance });
    },
  });

  const max = isApiError(withdraw.error) ? withdraw.error.problem.maxAmount : null;
  const error = withdraw.error && (
    <FormError>
      {withdraw.error.message}
      {max && ` Agora você pode sacar até ${formatBRL(max)}.`}
    </FormError>
  );

  return (
    <Card>
      <CardHeader
        icon={<Banknote className="size-5" />}
        title="Pedir um saque"
        description={`De ${formatBRL(p.minAmount)} a ${formatBRL(p.maxAmount)}`}
      />
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (outOfRange) return;
          withdraw.reset();
          setConfirming(true);
        }}
      >
        <Field
          label="Valor"
          htmlFor="payout-amount"
          error={amount && outOfRange ? `Escolha um valor de ${formatBRL(p.minAmount)} a ${formatBRL(p.maxAmount)}.` : undefined}
          hint={
            toNumber(p.nextFee) > 0
              ? `Este saque tem taxa de ${formatBRL(p.nextFee)}.`
              : `Sem taxa. Saques grátis neste mês: ${p.freeRemainingThisMonth} de ${p.freePerMonth}.`
          }
        >
          <div className="flex flex-wrap gap-3">
            <div className="relative w-48">
              <span className="absolute top-1/2 left-4 -translate-y-1/2 text-sm font-semibold text-ink-400">R$</span>
              <Input
                id="payout-amount"
                inputMode="decimal"
                className="pl-11 font-semibold"
                placeholder="0,00"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
                aria-invalid={!!amount && outOfRange}
              />
            </div>
            <Button type="button" variant="secondary" onClick={() => setAmount(p.maxAmount.replace(".", ","))}>
              Sacar tudo
            </Button>
            <Button type="submit" disabled={outOfRange}>
              Continuar
            </Button>
          </div>
        </Field>
      </form>

      <Modal open={confirming} onClose={() => !withdraw.isPending && setConfirming(false)} title="Confirmar saque">
        <dl className="mb-5 space-y-2.5 text-sm">
          <Row label="Você recebe" value={formatBRL(money)} />
          <Row label="Taxa" value={toNumber(p.nextFee) > 0 ? formatBRL(p.nextFee) : "Grátis"} />
          <Row label="Chave Pix" value={p.pixKey?.maskedKey ?? "—"} />
        </dl>
        {error}
        <Button className="mt-5 w-full" loading={withdraw.isPending} onClick={() => withdraw.mutate(money)}>
          Sacar {formatBRL(money)}
        </Button>
      </Modal>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-400">{label}</dt>
      <dd className="text-right font-semibold text-white">{value}</dd>
    </div>
  );
}
