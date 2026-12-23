"use client";

import { Clock, FileText, KeyRound, Mic, Percent, Wallet } from "lucide-react";
import { CreatorFaq } from "@/components/account/creator-faq";
import { PageTitle } from "@/components/dashboard/page-title";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { useRecipientRules } from "@/lib/api/queries";
import { formatBRL, formatDate, toNumber } from "@/lib/format";
import { errorText } from "@/lib/api/client";
import { useT } from "@/lib/texts/provider";

export default function RulesPage() {
  const t = useT();
  const { data: r, isLoading, error } = useRecipientRules();

  if (isLoading)
    return (
      <div className="grid gap-6 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-56 rounded-2xl" />
        ))}
      </div>
    );
  if (!r) return <FormError>{(error && errorText(error)) ?? t("painel.regras.nao-foi-possivel-carregar-as-regras")}</FormError>;

  return (
    <>
      <PageTitle title={t("painel.regras.regras-e-taxas")}>{t("painel.regras.os-valores-vigentes-para-a-sua")}</PageTitle>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="md:col-span-2">
          <CardHeader
            icon={<Percent className="size-5" />}
            title={t("painel.regras.taxa-de-por-doacao", { percentage: toNumber(r.fee.percentage).toLocaleString("pt-BR") })}
            description={t("painel.regras.minimo-de-por-doacao", { minAmount: formatBRL(r.fee.minAmount) })}
          />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-ink-400">
                  <th className="pb-3 font-medium">{t("painel.regras.doacao")}</th>
                  <th className="pb-3 font-medium">{t("painel.regras.taxa")}</th>
                  <th className="pb-3 text-right font-medium">{t("painel.regras.voce-recebe")}</th>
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
              {t.rich("painel.regras.se-quem-doa-escolher-pagar-a", { gross: formatBRL(r.fee.donorPaysFeeExample.gross), net: formatBRL(r.fee.donorPaysFeeExample.net), strong: (c) => <strong className="text-white">{c}</strong> })}
            </p>
          )}
        </Card>

        <Card>
          <CardHeader
            icon={<Clock className="size-5" />}
            title={t("painel.regras.retencao")}
            action={r.hold.trusted ? <Badge tone="brand">{t("painel.regras.conta-confiavel")}</Badge> : <Badge tone="neutral">{t("painel.regras.conta-nova")}</Badge>}
          />
          <p className="font-display text-4xl font-extrabold text-white">{r.hold.currentHours}h</p>
          <p className="mt-1 text-sm text-ink-400">{t("painel.regras.ate-cada-doacao-ficar-disponivel-para")}</p>
          <ul className="mt-4 space-y-1.5 text-sm text-ink-300">
            <li>{t("painel.regras.contas-novas-h", { newRecipientHours: r.hold.newRecipientHours })}</li>
            <li>
              {t("painel.regras.apos-dias-sem-problemas-h", { trustAfterDays: r.hold.trustAfterDays, trustedRecipientHours: r.hold.trustedRecipientHours })}
            </li>
            <li>{t("painel.regras.analise-de-devolucoes-dos-ultimos-dias", { medLookbackDays: r.hold.medLookbackDays })}</li>
          </ul>
        </Card>

        <Card>
          <CardHeader icon={<Wallet className="size-5" />} title={t("painel.regras.saque")} action={r.payout.verificationPending && <Badge tone="warn">{t("painel.regras.verificacao-pendente")}</Badge>} />
          <ul className="space-y-2.5 text-sm text-ink-300">
            <Row label={t("painel.regras.valor-minimo")} value={formatBRL(r.payout.minAmount)} />
            <Row label={t("painel.regras.saques-gratis-por-mes")} value={String(r.payout.freePerMonth)} />
            <Row label={t("painel.regras.tarifa-depois-disso")} value={formatBRL(r.payout.feeAmount)} />
            <Row label={t("painel.regras.titular")} value={r.payout.holderDocument} />
          </ul>
          {r.payout.verificationPending && (
            <p className="mt-4 text-xs text-ink-400">
              {t("painel.regras.a-verificacao-de-identidade-e-necessaria", { verificationDeadlineDays: r.payout.verificationDeadlineDays })}
            </p>
          )}
        </Card>

        <Card>
          <CardHeader icon={<FileText className="size-5" />} title={t("painel.regras.valores-minimos")} />
          <ul className="space-y-2.5 text-sm text-ink-300">
            <Row label={t("painel.regras.sua-doacao-minima")} value={formatBRL(r.minimums.minDonationAmount)} />
            <Row label={t("painel.regras.piso-da-plataforma")} value={formatBRL(r.minimums.donationFloor)} />
          </ul>
        </Card>

        <Card>
          <CardHeader icon={<Mic className="size-5" />} title={t("painel.regras.voz-e-mensagens")} />
          <ul className="space-y-2.5 text-sm text-ink-300">
            <Row label={t("painel.regras.mensagem-lida-inteira-a-partir-de")} value={formatBRL(r.voice.fullLengthMinAmount)} />
            <Row label={t("painel.regras.tamanho-maximo-da-mensagem")} value={String(r.voice.messageMaxChars)} />
            <Row label={t("painel.regras.caracteres-lidos-abaixo-de", { intermediateMinAmount: formatBRL(r.voice.intermediateMinAmount) })} value={String(r.voice.reducedMaxChars)} />
            <Row
              label={t("painel.regras.caracteres-lidos-de-ate", { intermediateMinAmount: formatBRL(r.voice.intermediateMinAmount), fullLengthMinAmount: formatBRL(r.voice.fullLengthMinAmount) })}
              value={String(r.voice.intermediateMaxChars)}
            />
          </ul>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader icon={<KeyRound className="size-5" />} title={t("painel.regras.chave-pix-e-termos")} />
          <ul className="grid gap-2.5 text-sm text-ink-300 sm:grid-cols-2">
            <Row label={t("painel.regras.espera-apos-trocar-a-chave-pix")} value={`${r.pixKeyChange.cooldownHours}h`} />
            <Row label={t("painel.regras.termos-aceitos")} value={`${r.terms.acceptedVersion} · ${formatDate(r.terms.acceptedAt)}`} />
            {r.terms.outdated && <Row label={t("painel.regras.versao-atual-dos-termos")} value={r.terms.currentVersion} />}
          </ul>
        </Card>

        <CreatorFaq rules={r} />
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
