"use client";

import { useMutation } from "@tanstack/react-query";
import { KeyRound, Undo2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { PIX_KEY_TYPES, pixKeyPlaceholder } from "@/components/wallet/pix-key-card";
import { simulator } from "@/lib/api/endpoints";
import type { PixKeyType } from "@/lib/api/types";
import { formatBRL, maskCpfOrCnpj, maskPixKey, toMoney, toNumber } from "@/lib/format";
import { errorText, isApiError } from "@/lib/api/client";
import { useFormRules, useT } from "@/lib/texts/provider";

export default function TestToolsPage() {
  const t = useT();
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold text-white">{t("dev.ferramentas.ferramentas-de-teste")}</h1>
      <p className="mt-1 mb-6 text-ink-400">{t("dev.ferramentas.atalhos-para-os-simuladores-do-backend")}</p>
      <div className="space-y-6">
        <RegisterKey />
        <SimulateMed />
      </div>
    </>
  );
}

function Done({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="rounded-xl border border-brand-400/25 bg-brand-400/8 px-4 py-3 text-sm break-words text-brand-300">
      {children}
    </p>
  );
}

function RegisterKey() {
  const t = useT();
  const rules = useFormRules();
  const [type, setType] = useState<PixKeyType>("EMAIL");
  const [key, setKey] = useState("");
  const [ownerDocument, setOwner] = useState("");
  const save = useMutation({ mutationFn: () => simulator.registerKey({ type, key: key.trim(), ownerDocument: ownerDocument.trim() }) });
  const fields = isApiError(save.error) ? save.error.fieldErrors : {};

  return (
    <Card>
      <CardHeader
        icon={<KeyRound className="size-5" />}
        title={t("dev.ferramentas.cadastrar-chave-no-diretorio-pix-falso")}
        description={t("dev.ferramentas.chaves-cpf-e-cnpj-ja-existem")}
      />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("dev.ferramentas.tipo")} htmlFor="t-type">
            <Select
              id="t-type"
              value={type}
              onChange={(e) => {
                setType(e.target.value as PixKeyType);
                setKey(""); // the text typed for one type does not fit another
              }}
            >
              {PIX_KEY_TYPES.map((x) => (
                <option key={x} value={x}>
                  {t.code("PixKeyType", x)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("dev.ferramentas.chave")} htmlFor="t-key" error={fields.key}>
            <Input id="t-key" required autoComplete="off" value={key} onChange={(e) => setKey(maskPixKey(e.target.value, type, rules))} placeholder={pixKeyPlaceholder(t, type)} />
          </Field>
        </div>
        <Field label={t("dev.ferramentas.cpf-ou-cnpj-do-dono")} htmlFor="t-owner" error={fields.ownerDocument} hint={t("dev.ferramentas.use-o-documento-do-criador-com")}>
          <Input id="t-owner" required autoComplete="off" value={ownerDocument} onChange={(e) => setOwner(maskCpfOrCnpj(e.target.value, rules))} />
        </Field>
        <FormError>{save.error && !fields.key && !fields.ownerDocument && errorText(save.error)}</FormError>
        {save.data && <Done>{t("dev.ferramentas.chave-cadastrada", { key: save.data.key })}</Done>}
        <Button type="submit" loading={save.isPending}>
          {t("dev.ferramentas.cadastrar-chave")}
        </Button>
      </form>
    </Card>
  );
}

function SimulateMed() {
  const t = useT();
  const [txid, setTxid] = useState("");
  const [amount, setAmount] = useState("");
  const med = useMutation({ mutationFn: () => simulator.med(txid.trim(), amount ? toMoney(toNumber(amount)) : undefined) });

  return (
    <Card>
      <CardHeader
        icon={<Undo2 className="size-5" />}
        title={t("dev.ferramentas.simular-med")}
        description={t("dev.ferramentas.o-doador-contesta-um-pix-pago")}
      />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          med.mutate();
        }}
      >
        <Field label={t("dev.ferramentas.txid-da-cobranca")} htmlFor="m-txid" hint={t("dev.ferramentas.aparece-na-tela-de-pagamento-em")}>
          <Input id="m-txid" required autoComplete="off" value={txid} onChange={(e) => setTxid(e.target.value)} />
        </Field>
        <Field label={t("dev.ferramentas.valor-opcional")} htmlFor="m-amount" hint={t("dev.ferramentas.em-branco-devolve-tudo")}>
          <Input id="m-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="0,00" />
        </Field>
        <FormError>{med.error && errorText(med.error)}</FormError>
        {med.data && <Done>{t("dev.ferramentas.devolvido", { amount: formatBRL(med.data.amount) })}</Done>}
        <Button type="submit" variant="danger" loading={med.isPending}>
          {t("dev.ferramentas.simular-med")}
        </Button>
      </form>
    </Card>
  );
}
