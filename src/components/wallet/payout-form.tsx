"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Banknote } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, FormError, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { errorText, isApiError } from "@/lib/api/client";
import { wallet } from "@/lib/api/endpoints";
import { qk } from "@/lib/api/queries";
import type { PayoutsResponse, PayoutView } from "@/lib/api/types";
import { formatBRL, toMoney, toNumber } from "@/lib/format";
import { useT } from "@/lib/texts/provider";

/** The request may have reached the backend without an answer, so the next try must be the same request. */
const outcomeUnknown = (e: Error) => !isApiError(e) || e.status >= 500 || e.code === "step-up-required";

export function PayoutForm({ p, onRequested }: { p: PayoutsResponse; onRequested: (payout: PayoutView) => void }) {
  const t = useT();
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
      {errorText(withdraw.error)}
      {max && t("components.wallet.payout-form.agora-voce-pode-sacar-ate", { max: formatBRL(max) })}
    </FormError>
  );

  return (
    <Card>
      <CardHeader
        icon={<Banknote className="size-5" />}
        title={t("components.wallet.payout-form.pedir-um-saque")}
        description={t("components.wallet.payout-form.de-a", { minAmount: formatBRL(p.minAmount), maxAmount: formatBRL(p.maxAmount) })}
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
          label={t("components.wallet.payout-form.valor")}
          htmlFor="payout-amount"
          error={amount && outOfRange ? t("components.wallet.payout-form.escolha-um-valor-de-a", { minAmount: formatBRL(p.minAmount), maxAmount: formatBRL(p.maxAmount) }) : undefined}
          hint={
            toNumber(p.nextFee) > 0
              ? t("components.wallet.payout-form.este-saque-tem-taxa-de", { nextFee: formatBRL(p.nextFee) })
              : t("components.wallet.payout-form.sem-taxa-saques-gratis-neste-mes", { freeRemainingThisMonth: p.freeRemainingThisMonth, freePerMonth: p.freePerMonth })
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
              {t("components.wallet.payout-form.sacar-tudo")}
            </Button>
            <Button type="submit" disabled={outOfRange}>
              {t("components.wallet.payout-form.continuar")}
            </Button>
          </div>
        </Field>
      </form>

      <Modal open={confirming} onClose={() => !withdraw.isPending && setConfirming(false)} title={t("components.wallet.payout-form.confirmar-saque")}>
        <dl className="mb-5 space-y-2.5 text-sm">
          <Row label={t("components.wallet.payout-form.voce-recebe")} value={formatBRL(money)} />
          <Row label={t("components.wallet.payout-form.taxa")} value={toNumber(p.nextFee) > 0 ? formatBRL(p.nextFee) : t("components.wallet.payout-form.gratis")} />
          <Row label={t("components.wallet.payout-form.chave-pix")} value={p.pixKey?.maskedKey ?? "—"} />
        </dl>
        {error}
        <Button className="mt-5 w-full" loading={withdraw.isPending} onClick={() => withdraw.mutate(money)}>
          {t("components.wallet.payout-form.sacar", { amount: formatBRL(money) })}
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
