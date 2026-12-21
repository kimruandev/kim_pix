"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { isApiError } from "@/lib/api/client";
import { wallet } from "@/lib/api/endpoints";
import { qk, usePixKey } from "@/lib/api/queries";
import type { PixKeyResponse, PixKeyType, PixKeyView } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";

export const pixKeyTypes: Record<PixKeyType, { label: string; placeholder: string }> = {
  CPF: { label: "CPF", placeholder: "000.000.000-00" },
  CNPJ: { label: "CNPJ", placeholder: "00.000.000/0000-00" },
  EMAIL: { label: "E-mail", placeholder: "voce@exemplo.com" },
  PHONE: { label: "Celular", placeholder: "(11) 99999-8888" },
  RANDOM: { label: "Chave aleatória", placeholder: "00000000-0000-0000-0000-000000000000" },
};

const statusBadges: Record<PixKeyView["status"], { label: string; tone: "brand" | "neutral" | "danger" }> = {
  ACTIVE: { label: "ativa", tone: "brand" },
  REPLACED: { label: "trocada", tone: "neutral" },
  BLOCKED: { label: "bloqueada", tone: "danger" },
};

export function PixKeyCard() {
  const { data: k, error } = usePixKey();
  const [editing, setEditing] = useState(false);

  if (!k) return error ? <FormError>{error.message}</FormError> : <Skeleton className="h-48 rounded-2xl" />;
  const blocked = !k.current && k.history[0]?.status === "BLOCKED";

  return (
    <Card id="chave-pix" className="scroll-mt-28">
      <CardHeader
        icon={<KeyRound className="size-5" />}
        title="Chave Pix para saque"
        description={`Precisa estar no mesmo documento da sua conta: ${k.holderDocument}`}
      />
      {k.current ? (
        <p className="text-sm text-ink-300">
          <span className="text-ink-400">{pixKeyTypes[k.current.type].label}:</span> <strong className="text-white">{k.current.maskedKey}</strong>
        </p>
      ) : (
        <p className="text-sm text-ink-300">
          {blocked
            ? "Sua chave foi bloqueada porque o banco informou outro titular. Cadastre uma chave que esteja no seu documento."
            : "Você ainda não cadastrou uma chave."}
        </p>
      )}
      {k.payoutsBlockedUntil && (
        <p className="mt-3 text-sm text-amber-200">Por causa da troca de chave, os saques voltam em {formatDateTime(k.payoutsBlockedUntil)}.</p>
      )}
      <Button className="mt-5" variant={k.current ? "outline" : "primary"} onClick={() => setEditing(true)}>
        {k.current ? "Trocar chave" : "Cadastrar chave"}
      </Button>

      {k.history.length > 0 && (
        <details className="mt-5 text-sm">
          <summary className="cursor-pointer text-ink-400 hover:text-white">Histórico de chaves</summary>
          <ul className="mt-3 divide-y divide-white/6">
            {k.history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="text-ink-100">
                  {pixKeyTypes[h.type].label}: {h.maskedKey}
                </span>
                <span className="flex items-center gap-3 text-xs text-ink-400">
                  {formatDateTime(h.createdAt)} <Badge tone={statusBadges[h.status].tone}>{statusBadges[h.status].label}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <Modal
        open={editing}
        onClose={() => setEditing(false)}
        title={k.current ? "Trocar chave Pix" : "Cadastrar chave Pix"}
        description={`A chave precisa ser do titular ${k.holderDocument}.`}
      >
        <PixKeyForm k={k} onDone={() => setEditing(false)} />
      </Modal>
    </Card>
  );
}

function PixKeyForm({ k, onDone }: { k: PixKeyResponse; onDone: () => void }) {
  const qc = useQueryClient();
  const [type, setType] = useState<PixKeyType>(k.personType === "PJ" ? "CNPJ" : "CPF");
  const [key, setKey] = useState("");
  const save = useMutation({
    mutationFn: () => wallet.changePixKey({ type, key: key.trim() }),
    onSuccess: (data) => {
      qc.setQueryData(qk.pixKey, data);
      qc.invalidateQueries({ queryKey: qk.payouts });
      toast.success("Chave Pix salva.");
      onDone();
    },
  });
  const fieldError = isApiError(save.error) ? save.error.fieldErrors.key : undefined;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (key.trim()) save.mutate();
      }}
    >
      <Field label="Tipo" htmlFor="key-type">
        <Select
          id="key-type"
          value={type}
          onChange={(e) => {
            setType(e.target.value as PixKeyType);
            setKey("");
            save.reset();
          }}
        >
          {Object.entries(pixKeyTypes).map(([value, t]) => (
            <option key={value} value={value}>
              {t.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Chave" htmlFor="key-value" error={fieldError}>
        <Input id="key-value" autoComplete="off" maxLength={100} value={key} onChange={(e) => setKey(e.target.value)} placeholder={pixKeyTypes[type].placeholder} />
      </Field>
      {k.current && (
        <p className="rounded-xl border border-amber-400/25 bg-amber-400/8 px-4 py-3 text-sm text-amber-200">
          Depois da troca, os saques ficam bloqueados por {k.changeCooldownHours} horas, para proteger sua conta.
        </p>
      )}
      <FormError>{!fieldError && save.error?.message}</FormError>
      <Button type="submit" className="w-full" disabled={!key.trim()} loading={save.isPending}>
        {k.current ? "Confirmar troca" : "Salvar chave"}
      </Button>
    </form>
  );
}
