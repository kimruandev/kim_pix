"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { errorText, isApiError } from "@/lib/api/client";
import { wallet } from "@/lib/api/endpoints";
import { qk, usePixKey } from "@/lib/api/queries";
import type { PixKeyResponse, PixKeyType, PixKeyView } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";
import { useFormRules, useT } from "@/lib/texts/provider";
import type { T } from "@/lib/texts/t";

export const PIX_KEY_TYPES: PixKeyType[] = ["CPF", "CNPJ", "EMAIL", "PHONE", "RANDOM"];
const formats: Partial<Record<PixKeyType, string>> = {
  CPF: "000.000.000-00",
  CNPJ: "00.000.000/0000-00",
  PHONE: "(11) 99999-8888",
  RANDOM: "00000000-0000-0000-0000-000000000000",
};
export const pixKeyPlaceholder = (t: T, type: PixKeyType) => formats[type] ?? t("components.wallet.pix-key-card.voce-exemplo-com");

const statusTones: Record<PixKeyView["status"], "brand" | "neutral" | "danger"> = { ACTIVE: "brand", REPLACED: "neutral", BLOCKED: "danger" };

export function PixKeyCard() {
  const t = useT();
  const { data: k, error } = usePixKey();
  const [editing, setEditing] = useState(false);

  if (!k) return error ? <FormError>{errorText(error)}</FormError> : <Skeleton className="h-48 rounded-2xl" />;

  return (
    <Card id="chave-pix" className="scroll-mt-28">
      <CardHeader
        icon={<KeyRound className="size-5" />}
        title={t("components.wallet.pix-key-card.chave-pix-para-saque")}
        description={t("components.wallet.pix-key-card.precisa-estar-no-mesmo-documento-da", { holderDocument: k.holderDocument })}
      />
      {k.current ? (
        <p className="text-sm text-ink-300">
          <span className="text-ink-400">{t.code("PixKeyType", k.current.type)}:</span> <strong className="text-white">{k.current.maskedKey}</strong>
        </p>
      ) : (
        <p className="text-sm text-ink-300">
          {k.lastKeyBlocked
            ? t("components.wallet.pix-key-card.sua-chave-foi-bloqueada-porque-o")
            : t("components.wallet.pix-key-card.voce-ainda-nao-cadastrou-uma-chave")}
        </p>
      )}
      {k.payoutsBlockedUntil && (
        <p className="mt-3 text-sm text-amber-200">{t("components.wallet.pix-key-card.por-causa-da-troca-de-chave", { payoutsBlockedUntil: formatDateTime(k.payoutsBlockedUntil) })}</p>
      )}
      <Button className="mt-5" variant={k.current ? "outline" : "primary"} onClick={() => setEditing(true)}>
        {k.current ? t("components.wallet.pix-key-card.trocar-chave") : t("components.wallet.pix-key-card.cadastrar-chave")}
      </Button>

      {k.history.length > 0 && (
        <details className="mt-5 text-sm">
          <summary className="cursor-pointer text-ink-400 hover:text-white">{t("components.wallet.pix-key-card.historico-de-chaves")}</summary>
          <ul className="mt-3 divide-y divide-white/6">
            {k.history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="text-ink-100">
                  {t.code("PixKeyType", h.type)}: {h.maskedKey}
                </span>
                <span className="flex items-center gap-3 text-xs text-ink-400">
                  {formatDateTime(h.createdAt)} <Badge tone={statusTones[h.status]}>{t.code("PixKeyStatus", h.status)}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <Modal
        open={editing}
        onClose={() => setEditing(false)}
        title={k.current ? t("components.wallet.pix-key-card.trocar-chave-pix") : t("components.wallet.pix-key-card.cadastrar-chave-pix")}
        description={t("components.wallet.pix-key-card.a-chave-precisa-ser-do-titular", { holderDocument: k.holderDocument })}
      >
        <PixKeyForm k={k} onDone={() => setEditing(false)} />
      </Modal>
    </Card>
  );
}

function PixKeyForm({ k, onDone }: { k: PixKeyResponse; onDone: () => void }) {
  const t = useT();
  const rules = useFormRules();
  const qc = useQueryClient();
  const [type, setType] = useState<PixKeyType>(k.defaultType);
  const [key, setKey] = useState("");
  const save = useMutation({
    mutationFn: () => wallet.changePixKey({ type, key: key.trim() }),
    onSuccess: (data) => {
      qc.setQueryData(qk.pixKey, data);
      qc.invalidateQueries({ queryKey: qk.payouts });
      toast.success(t("components.wallet.pix-key-card.chave-pix-salva"));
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
      <Field label={t("components.wallet.pix-key-card.tipo")} htmlFor="key-type">
        <Select
          id="key-type"
          value={type}
          onChange={(e) => {
            setType(e.target.value as PixKeyType);
            setKey("");
            save.reset();
          }}
        >
          {PIX_KEY_TYPES.map((x) => (
            <option key={x} value={x}>
              {t.code("PixKeyType", x)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t("components.wallet.pix-key-card.chave")} htmlFor="key-value" error={fieldError}>
        <Input id="key-value" autoComplete="off" maxLength={(type === "EMAIL" ? rules.pixKeyEmail : rules.pixKey).maxLength} value={key} onChange={(e) => setKey(e.target.value)} placeholder={pixKeyPlaceholder(t, type)} />
      </Field>
      {k.current && (
        <p className="rounded-xl border border-amber-400/25 bg-amber-400/8 px-4 py-3 text-sm text-amber-200">
          {t("components.wallet.pix-key-card.depois-da-troca-os-saques-ficam", { changeCooldownHours: k.changeCooldownHours })}
        </p>
      )}
      <FormError>{!fieldError && save.error && errorText(save.error)}</FormError>
      <Button type="submit" className="w-full" disabled={!key.trim()} loading={save.isPending}>
        {k.current ? t("components.wallet.pix-key-card.confirmar-troca") : t("components.wallet.pix-key-card.salvar-chave")}
      </Button>
    </form>
  );
}
