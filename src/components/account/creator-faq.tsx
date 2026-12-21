import { CircleHelp } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import type { RecipientRules } from "@/lib/api/types";
import { formatBRL, toNumber } from "@/lib/format";

/** Reminders and questions for creators. Every number comes from the backend rules. */
export function CreatorFaq({ rules: r }: { rules: RecipientRules }) {
  const days = r.payout.verificationDeadlineDays;
  const times = toNumber(r.payout.retainedFeeMultiplier).toLocaleString("pt-BR");
  const items: [string, string][] = [
    [
      "Preciso verificar minha identidade para receber doações?",
      "Não. A verificação só é necessária antes do primeiro saque. Mas vale fazer cedo, porque as doações têm prazo.",
    ],
    [
      "O que acontece se eu não verificar?",
      `Você tem ${days} dias, contados da doação mais antiga que ainda está no seu saldo. Depois disso, ou se a verificação for reprovada, as doações voltam aos doadores. A cada devolução, o prazo recomeça com as próximas doações.`,
    ],
    [
      "E se a devolução ao doador não der certo?",
      `Se o banco recusar a devolução, o valor fica retido. Ele só vem para você se a sua identidade for verificada, com ${times}x a taxa da plataforma.`,
    ],
    [
      "Por que meu saldo pode ficar negativo?",
      "Quem doou pode contestar o Pix no banco (o MED, Mecanismo Especial de Devolução). Se o dinheiro voltar para o doador depois de já ter sido sacado, seu saldo fica negativo e as próximas doações cobrem a diferença.",
    ],
    [
      "Quando posso sacar uma doação?",
      `Depois da retenção: ${r.hold.newRecipientHours} horas em contas novas e ${r.hold.trustedRecipientHours} horas depois de ${r.hold.trustAfterDays} dias sem problemas.`,
    ],
    [
      "Para qual chave Pix posso sacar?",
      `Só para uma chave do mesmo CPF ou CNPJ da sua conta (${r.payout.holderDocument}). Se você trocar a chave, os saques ficam bloqueados por ${r.pixKeyChange.cooldownHours} horas.`,
    ],
    [
      "Quanto custa sacar?",
      `São ${r.payout.freePerMonth} saques grátis por mês. Depois, cada um custa ${formatBRL(r.payout.feeAmount)}. O mínimo por saque é ${formatBRL(r.payout.minAmount)}.`,
    ],
  ];

  return (
    <Card id="duvidas" className="scroll-mt-28 md:col-span-2">
      <CardHeader icon={<CircleHelp className="size-5" />} title="Lembretes e dúvidas" />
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
