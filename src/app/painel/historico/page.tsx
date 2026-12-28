"use client";

import { useMutation } from "@tanstack/react-query";
import { Download, Mic, Video } from "lucide-react";
import { useState } from "react";
import { PageTitle } from "@/components/dashboard/page-title";
import { RequireRecipient } from "@/components/dashboard/require-recipient";
import { Button } from "@/components/ui/button";
import { Badge, Card, Skeleton } from "@/components/ui/card";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { MoneyInput } from "@/components/ui/money-input";
import { errorText, isApiError, type DownloadedFile } from "@/lib/api/client";
import { reports } from "@/lib/api/endpoints";
import { useDonationHistory } from "@/lib/api/queries";
import type { HistoryFilters, ReceivedDonation } from "@/lib/api/types";
import { formatBRL, formatBrasiliaDateTime, toMoney, toNumber } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";
import { useT } from "@/lib/texts/provider";
import { cn } from "@/lib/utils";

export default function HistoryPage() {
  return (
    <RequireRecipient>
      <Content />
    </RequireRecipient>
  );
}

/** The filters as typed. A date that was not touched is absent: the backend picks it and the field shows it. */
interface Typed {
  from?: string;
  to?: string;
  status: "" | ReceivedDonation["status"];
  minAmount: string;
  maxAmount: string;
  search: string;
}
const EMPTY: Typed = { status: "", minAmount: "", maxAmount: "", search: "" };

const money = (typed: string) => (typed ? toMoney(toNumber(typed)) : undefined);
const toFilters = (f: Typed): HistoryFilters => ({
  from: f.from || undefined,
  to: f.to || undefined,
  status: f.status || undefined,
  minAmount: money(f.minAmount),
  maxAmount: money(f.maxAmount),
  search: f.search.trim() || undefined,
});

function Content() {
  const t = useT();
  const [typed, setTyped] = useState(EMPTY);
  const applied = useDebounced(typed, 400);
  const q = useDonationHistory(toFilters(applied));
  const first = q.data?.pages[0];
  const donations = q.data?.pages.flatMap((p) => p.donations) ?? [];
  const from = typed.from ?? first?.from ?? "";
  const to = typed.to ?? first?.to ?? "";

  // With the filters as they are on screen now, even if the list is still catching up.
  const download = useMutation({ mutationFn: () => reports.exportDonations(toFilters(typed)), onSuccess: save });
  const update = (next: Typed) => {
    setTyped(next);
    download.reset();
  };
  const change = (f: Partial<Typed>) => update({ ...typed, ...f });

  // The list and the file share the filters, and so their errors.
  const errors = [q.error, download.error].filter((e) => e !== null);
  const fields: Record<string, string> = Object.assign({}, ...errors.map((e) => (isApiError(e) ? e.fieldErrors : {})));
  const general = errors.find((e) => !isApiError(e) || !Object.keys(e.fieldErrors).some((f) => f in toFilters(typed)));

  return (
    <>
      <PageTitle
        title={t("painel.historico.titulo")}
        action={
          <Button variant="outline" loading={download.isPending} onClick={() => download.mutate()} aria-describedby="export-help">
            <Download className="size-4" /> {t("painel.historico.baixar")}
          </Button>
        }
      >
        {t("painel.historico.explicacao")}
      </PageTitle>

      <Card className="mb-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t("painel.historico.de")} htmlFor="history-from" error={fields.from}>
            <Input id="history-from" type="date" value={from} onChange={(e) => change({ from: e.target.value, to })} aria-invalid={!!fields.from} />
          </Field>
          <Field label={t("painel.historico.ate")} htmlFor="history-to" error={fields.to}>
            <Input id="history-to" type="date" value={to} onChange={(e) => change({ from, to: e.target.value })} aria-invalid={!!fields.to} />
          </Field>
          <Field label={t("painel.historico.situacao")} htmlFor="history-status" error={fields.status}>
            <Select id="history-status" value={typed.status} onChange={(e) => change({ status: e.target.value as Typed["status"] })}>
              <option value="">{t("painel.historico.todas")}</option>
              <option value="PAID">{t("painel.historico.pagas")}</option>
              <option value="REFUNDED">{t("painel.historico.devolvidas")}</option>
            </Select>
          </Field>
          <Field label={t("painel.historico.valor-minimo")} htmlFor="history-min" error={fields.minAmount}>
            <MoneyInput id="history-min" value={typed.minAmount} onChange={(minAmount) => change({ minAmount })} aria-invalid={!!fields.minAmount} />
          </Field>
          <Field label={t("painel.historico.valor-maximo")} htmlFor="history-max" error={fields.maxAmount}>
            <MoneyInput id="history-max" value={typed.maxAmount} onChange={(maxAmount) => change({ maxAmount })} aria-invalid={!!fields.maxAmount} />
          </Field>
          <Field label={t("painel.historico.buscar")} htmlFor="history-search" error={fields.search}>
            <Input id="history-search" type="search" value={typed.search} onChange={(e) => change({ search: e.target.value })} aria-invalid={!!fields.search} />
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p id="export-help" className="text-xs text-ink-400">
            {t("painel.historico.baixar-ajuda")}
          </p>
          <Button variant="ghost" size="sm" disabled={typed === EMPTY} onClick={() => update(EMPTY)}>
            {t("painel.historico.limpar-filtros")}
          </Button>
        </div>
      </Card>

      {general && (
        <div className="mb-6">
          <FormError>{errorText(general)}</FormError>
        </div>
      )}

      {first ? (
        <Card className={cn("transition-opacity", (q.isPlaceholderData || applied !== typed) && "opacity-60")}>
          <div className="mb-4 flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm">
            <p className="font-semibold text-white">{t("painel.historico.resumo", { count: first.count, raisedAmount: formatBRL(first.raisedAmount) })}</p>
            <p className="text-ink-300">
              {t("painel.historico.no-seu-saldo")}: {formatBRL(first.netAmount)}
            </p>
          </div>
          {donations.length ? <DonationsTable donations={donations} /> : <p className="text-sm text-ink-400">{t("painel.historico.vazio")}</p>}
          {q.hasNextPage && (
            <Button variant="outline" className="mt-5 w-full" loading={q.isFetchingNextPage} disabled={q.isPlaceholderData} onClick={() => q.fetchNextPage()}>
              {t("painel.historico.ver-mais")}
            </Button>
          )}
        </Card>
      ) : (
        !q.error && <Skeleton className="h-96 rounded-2xl" />
      )}
    </>
  );
}

function DonationsTable({ donations }: { donations: ReceivedDonation[] }) {
  const t = useT();
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-160 text-left text-sm">
        <thead className="border-b border-white/8 text-xs text-ink-400 [&_th]:pr-4 [&_th]:pb-2 [&_th]:font-medium [&_th:last-child]:pr-0">
          <tr>
            <th scope="col">{t("painel.historico.data")}</th>
            <th scope="col">{t("painel.historico.doador")}</th>
            <th scope="col" className="text-right">
              {t("painel.historico.valor")}
            </th>
            <th scope="col" className="text-right">
              {t("painel.historico.taxa")}
            </th>
            <th scope="col" className="text-right">
              {t("painel.historico.no-seu-saldo")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/6 align-top text-ink-300 [&_td]:py-3 [&_td]:pr-4 [&_td:last-child]:pr-0">
          {donations.map((d) => (
            <tr key={d.id}>
              <td className="whitespace-nowrap">{formatBrasiliaDateTime(d.paidAt)}</td>
              <td className="w-full">
                <p className="font-semibold break-words text-white">{d.donorName}</p>
                {d.message && <p className="mt-0.5 [overflow-wrap:anywhere] whitespace-pre-line">{d.message}</p>}
                {(d.youtube || d.recordedAudio) && (
                  <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    {d.youtube && (
                      <>
                        <Badge>
                          <Video className="size-3" /> {t("painel.historico.com-video")}
                        </Badge>
                        <span>{d.youtube.title}</span>
                      </>
                    )}
                    {d.recordedAudio && (
                      <Badge>
                        <Mic className="size-3" /> {t("painel.historico.com-audio")}
                      </Badge>
                    )}
                  </p>
                )}
              </td>
              <td className="text-right whitespace-nowrap">
                <p className="font-semibold text-white">{formatBRL(d.amount)}</p>
                {d.status === "REFUNDED" ? (
                  <Badge tone="warn" className="mt-1">
                    {t("painel.historico.devolvida")}
                  </Badge>
                ) : (
                  toNumber(d.refundedAmount) > 0 && <p className="mt-0.5 text-xs text-amber-300">{t("painel.historico.devolvida-em-parte", { refundedAmount: formatBRL(d.refundedAmount) })}</p>
                )}
              </td>
              <td className="text-right whitespace-nowrap">
                {formatBRL(d.feeAmount)}
                {d.donorPaysFee && <p className="mt-0.5 text-xs text-ink-400">{t("painel.historico.doador-pagou-a-taxa")}</p>}
              </td>
              <td className="text-right font-semibold whitespace-nowrap text-brand-300">{formatBRL(d.netAmount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Hands the file to the browser, with the name the backend gave it. */
function save({ blob, name }: DownloadedFile) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000); // the download may start after the click
}
