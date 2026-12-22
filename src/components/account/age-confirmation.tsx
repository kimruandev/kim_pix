"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader } from "@/components/ui/card";
import { errorText } from "@/lib/api/client";
import { me } from "@/lib/api/endpoints";
import { qk } from "@/lib/api/queries";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/texts/provider";

export const AGE_CONFIRMATION_ID = "confirmar-idade";
export const AGE_CONFIRMATION_HREF = `/painel/seguranca#${AGE_CONFIRMATION_ID}`;

/** "Confirmar idade" section of Conta e segurança. Linked from the overview with #confirmar-idade. */
export function AgeConfirmationCard({ confirmedAt }: { confirmedAt: string | null }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const confirm = useMutation({
    mutationFn: me.confirmAge,
    onSuccess: (account) => {
      qc.setQueryData(qk.me, account);
      qc.invalidateQueries({ queryKey: qk.activation });
      toast.success(t("components.account.age-confirmation.idade-confirmada"));
    },
    onError: (e) => toast.error(errorText(e)),
  });

  // Arriving from a link (…#confirmar-idade): bring the section into view and focus it.
  useEffect(() => {
    if (window.location.hash === `#${AGE_CONFIRMATION_ID}`) {
      ref.current?.scrollIntoView({ block: "center" });
      ref.current?.focus({ preventScroll: true });
    }
  }, []);

  return (
    <Card
      ref={ref}
      id={AGE_CONFIRMATION_ID}
      tabIndex={-1}
      className="scroll-mt-24 outline-none focus:ring-2 focus:ring-brand-400/50"
    >
      <CardHeader
        icon={<CalendarCheck2 className="size-5" />}
        title={t("components.account.age-confirmation.confirmacao-de-idade")}
        description={t("components.account.age-confirmation.para-receber-doacoes-voce-precisa-ter")}
        action={confirmedAt ? <Badge tone="brand">{t("components.account.age-confirmation.confirmada")}</Badge> : <Badge tone="warn">{t("components.account.age-confirmation.pendente")}</Badge>}
      />

      {confirmedAt ? (
        <p className="text-sm text-ink-300">{t("components.account.age-confirmation.voce-confirmou-que-tem-18-anos", { confirmedAt: formatDate(confirmedAt) })}</p>
      ) : (
        <Button loading={confirm.isPending} onClick={() => confirm.mutate()}>
          {t("components.account.age-confirmation.confirmo-que-tenho-18-anos-ou")}
        </Button>
      )}
    </Card>
  );
}
