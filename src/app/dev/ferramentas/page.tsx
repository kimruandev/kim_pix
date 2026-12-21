"use client";

import { useMutation } from "@tanstack/react-query";
import { KeyRound, Undo2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { pixKeyTypes } from "@/components/wallet/pix-key-card";
import { simulator } from "@/lib/api/endpoints";
import type { PixKeyType } from "@/lib/api/types";
import { formatBRL, toMoney, toNumber } from "@/lib/format";

export default function TestToolsPage() {
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold text-white">Ferramentas de teste</h1>
      <p className="mt-1 mb-6 text-ink-400">Atalhos para os simuladores do backend. Não existem em produção.</p>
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
  const [type, setType] = useState<PixKeyType>("EMAIL");
  const [key, setKey] = useState("");
  const [ownerDocument, setOwner] = useState("");
  const save = useMutation({ mutationFn: () => simulator.registerKey({ type, key: key.trim(), ownerDocument: ownerDocument.trim() }) });

  return (
    <Card>
      <CardHeader
        icon={<KeyRound className="size-5" />}
        title="Cadastrar chave no diretório Pix falso"
        description="Chaves CPF e CNPJ já existem. E-mail, celular e chave aleatória precisam ser cadastrados aqui antes de virarem chave de saque."
      />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tipo" htmlFor="t-type">
            <Select id="t-type" value={type} onChange={(e) => setType(e.target.value as PixKeyType)}>
              {Object.entries(pixKeyTypes).map(([value, t]) => (
                <option key={value} value={value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Chave" htmlFor="t-key">
            <Input id="t-key" required autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder={pixKeyTypes[type].placeholder} />
          </Field>
        </div>
        <Field label="CPF ou CNPJ do dono" htmlFor="t-owner" hint="Use o documento do criador. Com outro, dá para testar a recusa por titular diferente.">
          <Input id="t-owner" required autoComplete="off" value={ownerDocument} onChange={(e) => setOwner(e.target.value)} />
        </Field>
        <FormError>{save.error?.message}</FormError>
        {save.data && <Done>Chave cadastrada: {save.data.key}</Done>}
        <Button type="submit" loading={save.isPending}>
          Cadastrar chave
        </Button>
      </form>
    </Card>
  );
}

function SimulateMed() {
  const [txid, setTxid] = useState("");
  const [amount, setAmount] = useState("");
  const med = useMutation({ mutationFn: () => simulator.med(txid.trim(), amount ? toMoney(toNumber(amount)) : undefined) });

  return (
    <Card>
      <CardHeader
        icon={<Undo2 className="size-5" />}
        title="Simular MED"
        description="O doador contesta um Pix pago e o banco devolve o dinheiro a ele. O saldo do criador pode ficar negativo."
      />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          med.mutate();
        }}
      >
        <Field label="txid da cobrança" htmlFor="m-txid" hint="Aparece na tela de pagamento, em “Copiar txid”, enquanto o Pix está pendente.">
          <Input id="m-txid" required autoComplete="off" value={txid} onChange={(e) => setTxid(e.target.value)} />
        </Field>
        <Field label="Valor (opcional)" htmlFor="m-amount" hint="Em branco, devolve tudo.">
          <Input id="m-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="0,00" />
        </Field>
        <FormError>{med.error?.message}</FormError>
        {med.data && <Done>Devolvido: {formatBRL(med.data.amount)}</Done>}
        <Button type="submit" variant="danger" loading={med.isPending}>
          Simular MED
        </Button>
      </form>
    </Card>
  );
}
