"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { errorText } from "@/lib/api/client";
import { admin } from "@/lib/api/endpoints";
import { useMe } from "@/lib/api/queries";
import type { PublicRecipientResponse } from "@/lib/api/types";
import { useT } from "@/lib/texts/provider";

/** On the creator's page, only for administrators: takes down an improper image. The backend checks the role. */
export function AdminRemoveAvatar({ recipient: r }: { recipient: PublicRecipientResponse }) {
  const t = useT();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const [open, setOpen] = useState(false);
  const remove = useMutation({
    mutationFn: () => admin.removeAvatar(r.slug),
    onSuccess: () => {
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["public-recipient"] });
      toast.success(t("painel.admin.criadores.imagem-removida"));
    },
  });
  if (me?.role !== "ADMIN" || !r.avatarUrl) return null;
  return (
    <>
      <Button size="sm" variant="danger" className="mt-4" onClick={() => setOpen(true)}>
        <Trash2 className="size-3.5" />{" "}{t("painel.admin.criadores.remover-imagem")}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t("painel.admin.criadores.remover-imagem")}
        description={t("painel.admin.criadores.confirmar-remocao-da-imagem", { displayName: r.displayName })}
      >
        <FormError>{remove.error && errorText(remove.error)}</FormError>
        <div className="mt-4 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t("painel.alertas.cancelar")}
          </Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
            {t("painel.admin.criadores.remover-imagem")}
          </Button>
        </div>
      </Modal>
    </>
  );
}
