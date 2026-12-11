"use client";

import { Clock, FileText, KeyRound, Mic, Percent, Wallet } from "lucide-react";
import { PageTitle } from "@/components/dashboard/page-title";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { useRecipientRules } from "@/lib/api/queries";
import { formatBRL, formatDate, toNumber } from "@/lib/format";

export default function RulesPage() {
  const { data: r, isLoading, error } = useRecipientRules();

  if (isLoading)
    return (
      <div className="grid gap-6 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-56 rounded-2xl" />
        ))}
      </div>
    );
  if (!r) return <FormError>{error?.message ?? "Não foi possível carregar as regras."}</FormError>;

  return (
    <>
      <PageTitle title="Regras e taxas">Os valores vigentes para a sua conta, direto dos parâmetros da plataforma.</PageTitle>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="md:col-span-2">
          <CardHeader
            icon={<Percent className="size-5" />}
            title={`Taxa de ${toNumber(r.fee.percentage).toLocaleString("pt-BR")}% por doação`}
            description={`Mínimo de ${formatBRL(r.fee.minAmount)} por doação.`}
          />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-ink-400">
                  <th className="pb-3 font-medium">Doação</th>
                  <th className="pb-3 font-medium">Taxa</th>
                  <th className="pb-3 text-right font-medium">Você recebe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {r.fee.examples.map((x) => (
                  <tr key={x.gross}>
                    <td className="py-3 font-semibold text-white">{formatBRL(x.gross)}</td>
                    <td className="py-3 text-ink-400">− {formatBRL(x.fee)}</td>
                    <td className="py-3 text-right font-semibold text-brand-300">{formatBRL(x.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {r.fee.donorPaysFeeExample && (
            <p className="mt-4 rounded-xl bg-ink-950/70 p-4 text-sm text-ink-400">
              Se quem doa escolher pagar a taxa: paga {formatBRL(r.fee.donorPaysFeeExample.gross)} e você recebe{" "}
              <strong className="text-white">{formatBRL(r.fee.donorPaysFeeExample.net)}</strong>.
            </p>
          )}
        </Card>

        <Card>
          <CardHeader
            icon={<Clock className="size-5" />}
            title="Retenção"
            action={r.hold.trusted ? <Badge tone="brand">Conta confiável</Badge> : <Badge tone="neutral">Conta nova</Badge>}
          />
          <p className="font-display text-4xl font-extrabold text-white">{r.hold.currentHours}h</p>
          <p className="mt-1 text-sm text-ink-400">até cada doação ficar disponível para saque.</p>
          <ul className="mt-4 space-y-1.5 text-sm text-ink-300">
            <li>• Contas novas: {r.hold.newRecipientHours}h</li>
            <li>
              • Após {r.hold.trustAfterDays} dias sem problemas: {r.hold.trustedRecipientHours}h
            </li>
            <li>• Análise de devoluções dos últimos {r.hold.medLookbackDays} dias</li>
          </ul>
        </Card>

        <Card>
          <CardHeader icon={<Wallet className="size-5" />} title="Saque" action={r.payout.verificationPending && <Badge tone="warn">Verificação pendente</Badge>} />
          <ul className="space-y-2.5 text-sm text-ink-300">
            <Row label="Valor mínimo" value={formatBRL(r.payout.minAmount)} />
            <Row label="Saques grátis por mês" value={String(r.payout.freePerMonth)} />
            <Row label="Tarifa depois disso" value={formatBRL(r.payout.feeAmount)} />
            <Row label="Titular" value={r.payout.holderDocument} />
          </ul>
          {r.payout.verificationPending && (
            <p className="mt-4 text-xs text-ink-400">A verificação de identidade é pedida no seu primeiro saque.</p>
          )}
        </Card>

        <Card>
          <CardHeader icon={<FileText className="size-5" />} title="Valores mínimos" />
          <ul className="space-y-2.5 text-sm text-ink-300">
            <Row label="Sua doação mínima" value={formatBRL(r.minimums.minDonationAmount)} />
            <Row label="Piso da plataforma" value={formatBRL(r.minimums.donationFloor)} />
            <Row label="Doação máxima" value={formatBRL(r.minimums.donationMax)} />
            <Row label="Mensagem de áudio (padrão)" value={formatBRL(r.minimums.audioMessageDefault)} />
            <Row label="Mensagem de áudio (piso)" value={formatBRL(r.minimums.audioMessageFloor)} />
          </ul>
        </Card>

        <Card>
          <CardHeader icon={<Mic className="size-5" />} title="Voz e mensagens" />
          <ul className="space-y-2.5 text-sm text-ink-300">
            <Row label="Mensagem lida inteira a partir de" value={formatBRL(r.voice.fullLengthMinAmount)} />
            <Row label="Tamanho máximo da mensagem" value={`${r.voice.messageMaxChars} caracteres`} />
            <Row label="Leitura reduzida (abaixo do valor)" value={`${r.voice.reducedMaxChars} caracteres`} />
          </ul>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader icon={<KeyRound className="size-5" />} title="Chave Pix e termos" />
          <ul className="grid gap-2.5 text-sm text-ink-300 sm:grid-cols-2">
            <Row label="Espera após trocar a chave Pix" value={`${r.pixKeyChange.cooldownHours}h`} />
            <Row label="Termos aceitos" value={`${r.terms.acceptedVersion} · ${formatDate(r.terms.acceptedAt)}`} />
            {r.terms.currentVersion !== r.terms.acceptedVersion && <Row label="Versão atual dos termos" value={r.terms.currentVersion} />}
          </ul>
        </Card>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex justify-between gap-4">
      <span className="text-ink-400">{label}</span>
      <span className="text-right font-semibold text-white">{value}</span>
    </li>
  );
}
