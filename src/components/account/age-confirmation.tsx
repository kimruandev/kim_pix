"use client";

import { CalendarCheck2, FlaskConical } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader } from "@/components/ui/card";
import { useAgeConfirmation } from "@/lib/age-confirmation";
import { formatDate } from "@/lib/format";

export const AGE_CONFIRMATION_ID = "confirmar-idade";
export const AGE_CONFIRMATION_HREF = `/painel/seguranca#${AGE_CONFIRMATION_ID}`;

/** "Confirmar idade" section of Conta e segurança. Linked from the overview with #confirmar-idade. */
export function AgeConfirmationCard({ userId }: { userId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const age = useAgeConfirmation(userId);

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
        title="Confirmação de idade"
        description="Para receber doações você precisa ter 18 anos ou mais."
        action={age.confirmed ? <Badge tone="brand">Confirmada</Badge> : <Badge tone="warn">Pendente</Badge>}
      />

      {age.confirmed ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink-300">
          <span>Você confirmou que tem 18 anos ou mais em {formatDate(age.confirmedAt)}.</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              age.undo();
              toast("Confirmação de idade desfeita.");
            }}
          >
            Desfazer
          </Button>
        </div>
      ) : (
        <Button
          onClick={() => {
            age.confirm();
            toast.success("Idade confirmada.");
          }}
        >
          Confirmo que tenho 18 anos ou mais
        </Button>
      )}

      <p className="mt-4 flex items-start gap-2 rounded-lg border border-dashed border-white/10 px-3 py-2 text-xs text-ink-400">
        <FlaskConical className="mt-0.5 size-3.5 shrink-0" />
        Recurso provisório de desenvolvimento: a confirmação fica salva só neste navegador até a API ter a verificação de idade.
      </p>
    </Card>
  );
}
