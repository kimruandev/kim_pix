"use client";

import { CircleHelp } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import type { RecipientRules } from "@/lib/api/types";
import { formatBRL, toNumber } from "@/lib/format";
import { useT } from "@/lib/texts/provider";

/** Reminders and questions for creators. Every number comes from the backend rules. */
export function CreatorFaq({ rules: r }: { rules: RecipientRules }) {
  const t = useT();
  const times = toNumber(r.payout.retainedFeeMultiplier).toLocaleString("pt-BR");
  const items: [string, string][] = [
    [
      t("components.account.creator-faq.preciso-verificar-minha-identidade-para-receber"),
      t("components.account.creator-faq.nao-a-verificacao-so-e-necessaria"),
    ],
    [
      t("components.account.creator-faq.o-que-acontece-se-eu-nao"),
      t("components.account.creator-faq.voce-tem-dias-contados-da-doacao", { days: r.payout.verificationDeadlineDays }),
    ],
    [
      t("components.account.creator-faq.e-se-a-devolucao-ao-doador"),
      t("components.account.creator-faq.se-o-banco-recusar-a-devolucao", { feeMultiplier: times }),
    ],
    [
      t("components.account.creator-faq.por-que-meu-saldo-pode-ficar"),
      t("components.account.creator-faq.quem-doou-pode-contestar-o-pix"),
    ],
    [
      t("components.account.creator-faq.quando-posso-sacar-uma-doacao"),
      t("components.account.creator-faq.depois-da-retencao-horas-em-contas", {
        newRecipientHours: r.hold.newRecipientHours,
        trustedRecipientHours: r.hold.trustedRecipientHours,
        trustAfterDays: r.hold.trustAfterDays,
      }),
    ],
    [
      t("components.account.creator-faq.para-qual-chave-pix-posso-sacar"),
      t("components.account.creator-faq.so-para-uma-chave-do-mesmo", { holderDocument: r.payout.holderDocument, cooldownHours: r.pixKeyChange.cooldownHours }),
    ],
    [
      t("components.account.creator-faq.quanto-custa-sacar"),
      t("components.account.creator-faq.sao-saques-gratis-por-mes-depois", {
        freePerMonth: r.payout.freePerMonth,
        feeAmount: formatBRL(r.payout.feeAmount),
        minAmount: formatBRL(r.payout.minAmount),
      }),
    ],
  ];

  return (
    <Card id="duvidas" className="scroll-mt-28 md:col-span-2">
      <CardHeader icon={<CircleHelp className="size-5" />} title={t("components.account.creator-faq.lembretes-e-duvidas")} />
      <div className="divide-y divide-white/6">
        {items.map(([question, answer]) => (
          <details key={question} className="group py-3.5 first:pt-0 last:pb-0">
            <summary className="cursor-pointer text-sm font-semibold text-white">{question}</summary>
            <p className="mt-2 text-sm leading-relaxed text-ink-300">{answer}</p>
          </details>
        ))}
      </div>
    </Card>
  );
}
