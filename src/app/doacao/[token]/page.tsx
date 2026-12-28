"use client";

import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, CirclePlay, Clock, FlaskConical, Mic, RotateCcw, TimerOff, Undo2, XCircle } from "lucide-react";
import { useParams } from "next/navigation";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/logo";
import { DonationGoal } from "@/components/engagement/goal-bar";
import { Button, LinkButton } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { errorText, isApiError } from "@/lib/api/client";
import { simulator } from "@/lib/api/endpoints";
import { useDonation, usePlatformInfo } from "@/lib/api/queries";
import type { Donation } from "@/lib/api/types";
import { formatBRL, formatDate, formatDateTime, toMoney, toNumber } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useT } from "@/lib/texts/provider";

export default function DonationPage() {
  const t = useT();
  const token = decodeURIComponent(useParams<{ token: string }>().token);
  const donation = useDonation(token);
  const d = donation.data;
  const missing = isApiError(donation.error) && donation.error.status === 404;

  return (
    <div className="relative min-h-dvh">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-gradient-to-b from-brand-500/15 to-transparent" />
      <header className="relative mx-auto flex h-18 max-w-lg items-center px-5">
        <Logo />
      </header>
      <main className="relative mx-auto max-w-lg px-5 pt-4 pb-20">
        <div className="rounded-3xl border border-white/10 bg-ink-900/95 p-6 shadow-2xl shadow-black/40 md:p-8">
          {d ? (
            <DonationView d={d} onChange={() => donation.refetch()} />
          ) : donation.isError ? (
            <Result icon={<XCircle className="text-red-300" />} title={missing ? t("doacao.token.doacao-nao-encontrada") : t("doacao.token.nao-foi-possivel-carregar")}>
              {missing ? t("doacao.token.o-link-esta-incompleto-ou-ja") : t("doacao.token.verifique-sua-conexao-e-tente-de")}
              {!missing && (
                <Button variant="outline" className="mt-6 w-full" onClick={() => donation.refetch()} loading={donation.isFetching}>
                  {t("doacao.token.tentar-de-novo")}
                </Button>
              )}
            </Result>
          ) : (
            <Skeleton className="h-96" />
          )}
        </div>
      </main>
    </div>
  );
}

function DonationView({ d, onChange }: { d: Donation; onChange: () => void }) {
  const t = useT();
  const again = `/doar/${d.recipient.slug}`;
  switch (d.status) {
    case "PENDING":
      return <Payment d={d} onChange={onChange} />;
    case "PAID":
      return <Receipt d={d} />;
    case "EXPIRED":
      return (
        <Result icon={<TimerOff className="text-amber-300" />} title={t("doacao.token.o-pix-venceu")}>
          {t("doacao.token.este-codigo-nao-vale-mais-para")}
          <LinkButton href={again} className="mt-6 w-full">
            <RotateCcw className="size-4" />{" "}{t("doacao.token.gerar-outro-pix")}
          </LinkButton>
        </Result>
      );
    case "FAILED":
      return (
        <Result icon={<XCircle className="text-red-300" />} title={t("doacao.token.valor-diferente-do-cobrado")}>
          {t("doacao.token.o-pix-pago-tinha-um-valor", { total: formatBRL(d.total) })}
          <LinkButton href={again} className="mt-6 w-full">
            {t("doacao.token.tentar-de-novo")}
          </LinkButton>
        </Result>
      );
    case "REFUNDED":
      return (
        <Result icon={<Undo2 className="text-volt-400" />} title={t("doacao.token.doacao-devolvida")}>
          {t("doacao.token.o-pix-de-para-foi-devolvido", { total: formatBRL(d.total), displayName: d.recipient.displayName })}
        </Result>
      );
  }
}

function Payment({ d, onChange }: { d: Donation; onChange: () => void }) {
  const t = useT();
  const { data: info } = usePlatformInfo();
  const now = useNow();
  const pix = d.pix;
  if (!pix) return <Skeleton className="h-96" />;
  const left = Math.max(0, Math.floor((new Date(pix.expiresAt).getTime() - now) / 1000));

  return (
    <div className="text-center">
      <p className="text-sm text-ink-400">{t("doacao.token.doacao-para", { displayName: d.recipient.displayName })}</p>
      <h1 className="mt-1 font-display text-4xl font-extrabold text-white">{formatBRL(d.total)}</h1>
      <p className="mt-2 flex items-center justify-center gap-1.5 text-sm text-ink-300" role="timer">
        <Clock className="size-4 text-brand-300" />
        {left > 0 ? (
          <span>
            {t.rich("doacao.token.vence-em", {
              timeLeft: `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`,
              strong: (c) => <strong className="font-mono text-white">{c}</strong>,
            })}
          </span>
        ) : (
          t("doacao.token.conferindo-o-pagamento")
        )}
      </p>

      {/* SVG data URI from the API: nothing for next/image to optimize. */}
      <img src={pix.qrCode} alt={t("doacao.token.qr-code-do-pix")} className="mx-auto mt-6 size-60 rounded-2xl bg-white p-3" />
      <p className="mt-4 text-sm text-ink-400">{t("doacao.token.no-app-do-seu-banco-escolha")}</p>
      <p className="mt-3 truncate rounded-xl border border-white/10 bg-ink-950 px-4 py-3 text-left font-mono text-xs text-ink-300">{pix.copyAndPaste}</p>
      <CopyButton text={pix.copyAndPaste} className="mt-3 w-full" size="lg">
        {t("doacao.token.copiar-codigo-pix")}
      </CopyButton>
      <p className="mt-4 text-xs text-ink-400">{t("doacao.token.esta-pagina-muda-sozinha-quando-o")}</p>

      {info?.testMode && <PaymentSimulator txid={pix.txid} total={d.total} delay={info.autopilotDelaySeconds} onChange={onChange} />}
      <Summary d={d} />
    </div>
  );
}

function PaymentSimulator({ txid, total, delay, onChange }: { txid: string; total: string; delay: number | null; onChange: () => void }) {
  const t = useT();
  const pay = useMutation({
    mutationFn: (amount?: string) => simulator.payCharge(txid, amount),
    onError: (e) => toast.error(errorText(e)),
    onSettled: onChange,
  });
  return (
    <div className="mt-6 rounded-2xl border border-dashed border-amber-400/30 bg-amber-400/5 p-4 text-left text-sm">
      <p className="flex items-center gap-2 font-semibold text-amber-200">
        <FlaskConical className="size-4" /> {delay ? t("doacao.token.pagamento-simulado-em-s", { autopilotDelaySeconds: delay }) : t("doacao.token.pagamento-simulado")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={pay.isPending} onClick={() => pay.mutate(undefined)}>
          {t("doacao.token.simular-pagamento-agora")}
        </Button>
        <Button size="sm" variant="secondary" disabled={pay.isPending} onClick={() => pay.mutate(toMoney(toNumber(total) + 1))}>
          {t("doacao.token.simular-pix-com-valor-errado")}
        </Button>
        <CopyButton size="sm" variant="ghost" text={txid}>
          {t("doacao.token.copiar-txid")}
        </CopyButton>
      </div>
      <p className="mt-2 text-xs text-ink-400">{t("doacao.token.guarde-o-txid-agora-se-quiser")}</p>
    </div>
  );
}

function Receipt({ d }: { d: Donation }) {
  const t = useT();
  return (
    <div className="text-center">
      <CheckCircle2 className="mx-auto size-14 text-brand-300" />
      <h1 className="mt-4 font-display text-3xl font-extrabold text-white">{t("doacao.token.doacao-paga")}</h1>
      <p className="mt-2 text-ink-400">{t("doacao.token.obrigado-por-apoiar", { displayName: d.recipient.displayName })}</p>
      <DonationGoal slug={d.recipient.slug} className="mt-6 text-left" />
      <Summary d={d} />
      <LinkButton href={`/doar/${d.recipient.slug}`} variant="outline" className="mt-6 w-full">
        {t("doacao.token.doar-de-novo")}
      </LinkButton>
      <p className="mt-4 text-xs text-ink-400">{t("doacao.token.este-recibo-fica-disponivel-neste-link", { accessExpiresAt: formatDate(d.accessExpiresAt) })}</p>
    </div>
  );
}

/** Name and message come from the backend: they are the moderated versions, the ones shown on stream. */
function Summary({ d }: { d: Donation }) {
  const t = useT();
  const rows: [string, ReactNode][] = [
    [t("doacao.token.para"), d.recipient.displayName],
    [t("doacao.token.seu-nome"), d.donorName],
    [t("doacao.token.mensagem"), d.message],
    [t("doacao.token.taxa-da-plataforma"), formatBRL(d.fee)],
    [t("doacao.token.recebe", { displayName: d.recipient.displayName }), formatBRL(d.net)],
    [t("doacao.token.total"), formatBRL(d.total)],
    [t("doacao.token.pago-em"), d.paidAt && formatDateTime(d.paidAt)],
    [t("doacao.token.id-do-pix"), d.endToEndId && <span className="font-mono text-xs break-all">{d.endToEndId}</span>],
  ];
  return (
    <div className="mt-6 space-y-2.5 rounded-2xl bg-ink-950/70 p-5 text-left text-sm">
      <dl className="space-y-2.5">
      {rows.map(
        ([label, v]) =>
          v && (
            <div key={label} className="flex justify-between gap-6">
              <dt className="shrink-0 text-ink-400">{label}</dt>
              <dd className="min-w-0 text-right font-medium break-words text-white">{v}</dd>
            </div>
          ),
      )}
      </dl>
      {d.youtube && <Attachment icon={<CirclePlay />}>{t("components.donation.donation-attachment.video-escolhido", { videoTitle: d.youtube.title })}</Attachment>}
      {d.hasRecordedAudio && <Attachment icon={<Mic />}>{t("components.donation.donation-attachment.audio")}</Attachment>}
    </div>
  );
}

const Attachment = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <div className="flex gap-2 font-medium break-words text-white [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-brand-300">
    {icon}
    <span className="min-w-0">{children}</span>
  </div>
);

function Result({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="py-6 text-center [&>svg]:mx-auto [&>svg]:size-14">
      {icon}
      <h1 className="mt-4 font-display text-2xl font-extrabold text-white">{title}</h1>
      <div className="mt-2 text-ink-400">{children}</div>
    </div>
  );
}
