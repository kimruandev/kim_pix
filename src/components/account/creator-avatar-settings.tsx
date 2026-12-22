"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImageUp, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { CreatorAvatar } from "@/components/donation/creator-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { errorText } from "@/lib/api/client";
import { recipients } from "@/lib/api/endpoints";
import { qk, useMe } from "@/lib/api/queries";
import type { RecipientResponse } from "@/lib/api/types";
import { useFormRules, useT } from "@/lib/texts/provider";

export function AvatarSettings({ r }: { r: RecipientResponse }) {
  const t = useT();
  const { avatar: rules } = useFormRules();
  const { data: me } = useMe();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [tooLarge, setTooLarge] = useState(false);

  const save = useMutation({
    mutationFn: (file: File | null) => (file ? recipients.setAvatar(file) : recipients.removeAvatar()),
    onSuccess: (data, file) => {
      qc.setQueryData(qk.recipient, data);
      qc.invalidateQueries({ queryKey: qk.publicRecipient(data.slug) });
      toast.success(t(file ? "components.account.creator-avatar.imagem-salva" : "components.account.creator-avatar.imagem-removida"));
    },
  });

  const limits = t("components.account.creator-avatar.formatos-e-tamanho", {
    formats: (rules.contentTypes ?? []).map((x) => x.replace("image/", "").toUpperCase()).join(", "),
    maxMegabytes: (rules.maxBytes ?? 0) / 1024 / 1024,
    minWidth: rules.minWidth,
    minHeight: rules.minHeight,
  });

  function choose(file: File) {
    save.reset();
    // Too much to send only to be refused: the limits, shown as an error, say why.
    const refused = file.size > (rules.maxBytes ?? Infinity);
    setTooLarge(refused);
    if (!refused) save.mutate(file);
  }

  return (
    <Card>
      <CardHeader icon={<ImageUp className="size-5" />} title={t("components.account.creator-avatar.titulo")} description={t("components.account.creator-avatar.explicacao")} />
      <div className="flex flex-wrap items-center gap-5">
        <CreatorAvatar name={me?.displayName ?? ""} url={r.avatarUrl} />
        <div className="min-w-0 flex-1 space-y-3">
          <input
            ref={input}
            type="file"
            hidden
            aria-label={t("components.account.creator-avatar.escolher")}
            accept={rules.contentTypes?.join(",")}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // so choosing the same file again also counts as a change
              if (file) choose(file);
            }}
          />
          <div className="flex flex-wrap gap-3">
            <Button size="sm" loading={save.isPending} onClick={() => input.current?.click()}>
              {save.isPending ? t("components.account.creator-avatar.enviando") : r.avatarUrl ? t("components.account.creator-avatar.trocar") : t("components.account.creator-avatar.escolher")}
            </Button>
            {r.avatarUrl && (
              <Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => save.mutate(null)}>
                <Trash2 className="size-4" />{" "}{t("components.account.creator-avatar.remover")}
              </Button>
            )}
          </div>
          {!tooLarge && <p className="text-xs text-ink-400">{limits}</p>}
          <FormError>{tooLarge ? limits : save.error && errorText(save.error)}</FormError>
        </div>
      </div>
    </Card>
  );
}
