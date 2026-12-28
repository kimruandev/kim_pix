"use client";

import { CalendarClock, ChartSpline, Coins, Trophy } from "lucide-react";
import { useState, type ReactNode } from "react";
import { PageTitle } from "@/components/dashboard/page-title";
import { RequireRecipient } from "@/components/dashboard/require-recipient";
import { DonorList } from "@/components/engagement/donor-ranking";
import { Heatmap } from "@/components/reports/heatmap";
import { Timeline } from "@/components/reports/timeline";
import { Card, CardHeader, Skeleton } from "@/components/ui/card";
import { Field, FormError, Input } from "@/components/ui/form";
import { Segmented } from "@/components/ui/segmented";
import { errorText, isApiError } from "@/lib/api/client";
import { useReport } from "@/lib/api/queries";
import type { CreatorReport, ReportFilters, ReportGrouping } from "@/lib/api/types";
import { addDays, brasiliaToday, formatBRL, toNumber } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";
import { useT } from "@/lib/texts/provider";
import { cn } from "@/lib/utils";

const GROUPINGS: ReportGrouping[] = ["DAY", "WEEK", "MONTH"];
const PRESETS = ["7", "30", "90", "month", "year"] as const;
type Preset = (typeof PRESETS)[number];

/** The first day of a preset. They all end today, which is the backend's default. */
function firstDay(preset: Preset, today: string) {
  if (preset === "month") return `${today.slice(0, 7)}-01`;
  if (preset === "year") return `${today.slice(0, 4)}-01-01`;
  return addDays(today, 1 - Number(preset));
}

export default function ReportsPage() {
  return (
    <RequireRecipient>
      <Content />
    </RequireRecipient>
  );
}

function Content() {
  const t = useT();
  const [preset, setPreset] = useState<Preset>();
  // Until a date is chosen, the backend picks the period and the fields show the one it used.
  const [filters, setFilters] = useState<ReportFilters>({});
  const applied = useDebounced(filters, 400); // a year is typed one digit at a time
  const { data, error, isPlaceholderData } = useReport({ from: applied.from || undefined, to: applied.to || undefined, groupBy: applied.groupBy });
  const fields = isApiError(error) ? error.fieldErrors : {};
  const from = filters.from ?? data?.from ?? "";
  const to = filters.to ?? data?.to ?? "";

  const today = brasiliaToday();
  const matching = to === today ? PRESETS.find((p) => firstDay(p, today) === from) : undefined;
  // Another period starts again with the grouping the backend picks for it.
  const choose = (p: Preset) => {
    setPreset(p);
    setFilters({ from: firstDay(p, today) });
  };
  const type = (dates: Pick<ReportFilters, "from" | "to">) => {
    setPreset(undefined);
    setFilters({ from, to, ...dates });
  };

  return (
    <>
      <PageTitle title={t("painel.relatorios.titulo")}>{t("painel.relatorios.explicacao")}</PageTitle>
      <div className="mb-6 flex flex-wrap items-start gap-4">
        <Field label={t("painel.relatorios.de")} htmlFor="report-from" error={fields.from}>
          <Input id="report-from" type="date" value={from} onChange={(e) => type({ from: e.target.value })} aria-invalid={!!fields.from} />
        </Field>
        <Field label={t("painel.relatorios.ate")} htmlFor="report-to" error={fields.to}>
          <Input id="report-to" type="date" value={to} onChange={(e) => type({ to: e.target.value })} aria-invalid={!!fields.to} />
        </Field>
        <Segmented
          className="sm:mt-8"
          options={PRESETS.map((p) => ({
            value: p,
            label: p === "month" ? t("painel.relatorios.este-mes") : p === "year" ? t("painel.relatorios.este-ano") : t("painel.relatorios.ultimos-dias", { days: Number(p) }),
          }))}
          value={preset ?? matching}
          onChange={choose}
        />
      </div>
      {error && !fields.from && !fields.to && <FormError>{errorText(error)}</FormError>}
      {data ? (
        <div className={cn("space-y-6 transition-opacity", (isPlaceholderData || applied !== filters) && "opacity-60")}>
          <Report report={data} onGroup={(groupBy) => setFilters({ ...filters, groupBy })} />
        </div>
      ) : (
        !error && <Skeleton className="h-96 rounded-2xl" />
      )}
    </>
  );
}

function Report({ report: r, onGroup }: { report: CreatorReport; onGroup: (groupBy: ReportGrouping) => void }) {
  const t = useT();
  const largestBand = Math.max(...r.amountBands.map((b) => toNumber(b.raisedAmount)));

  return (
    <>
      <Card>
        <div className="grid gap-6 md:grid-cols-[1.4fr_1fr_1fr]">
          <Figure label={t("painel.relatorios.arrecadado")} value={formatBRL(r.totals.raisedAmount)} large>
            {t("painel.relatorios.arrecadado-ajuda")}
          </Figure>
          <Figure label={t("painel.relatorios.doacoes")} value={String(r.totals.donations)} />
          <Figure label={t("painel.relatorios.media")} value={formatBRL(r.totals.averageAmount)} />
        </div>
        <div className="mt-6 grid gap-6 border-t border-white/8 pt-5 md:grid-cols-[1.4fr_1fr_1fr]">
          <Detail label={t("painel.relatorios.pago-pelos-doadores")} value={r.totals.grossAmount}>
            {t("painel.relatorios.pago-pelos-doadores-ajuda")}
          </Detail>
          <Detail label={t("painel.relatorios.taxa")} value={r.totals.feeAmount} />
          <Detail label={t("painel.relatorios.no-seu-saldo")} value={r.totals.netAmount} />
        </div>
        <p className="mt-5 text-xs text-ink-400">{t("painel.relatorios.o-que-conta")}</p>
      </Card>

      {r.totals.donations === 0 ? (
        <Card className="text-sm text-ink-400">{t("painel.relatorios.vazio")}</Card>
      ) : (
        <>
          <Card>
            <div className="mb-2 flex flex-wrap items-start justify-between gap-x-4">
              <CardHeader icon={<ChartSpline className="size-5" />} title={t("painel.relatorios.evolucao")} description={t("painel.relatorios.arrecadado")} />
              <div className="mb-5 flex items-center gap-2 text-xs text-ink-400">
                {t("painel.relatorios.ver-por")}
                <Segmented
                  label={t("painel.relatorios.ver-por")}
                  options={GROUPINGS.map((g) => ({ value: g, label: t.code("ReportGrouping", g) }))}
                  value={r.groupBy}
                  onChange={onGroup}
                />
              </div>
            </div>
            <Timeline key={`${r.from}${r.to}${r.groupBy}`} points={r.timeline} groupBy={r.groupBy} />
          </Card>

          <Card>
            <CardHeader icon={<CalendarClock className="size-5" />} title={t("painel.relatorios.mapa-de-calor")} />
            <Heatmap rows={r.heatmap} best={r.bestTime} />
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader icon={<Coins className="size-5" />} title={t("painel.relatorios.faixas")} />
              <ul className="space-y-4 text-sm">
                {r.amountBands.map((b) => (
                  <li key={b.minAmount}>
                    <div className="flex justify-between gap-4">
                      <span className="text-ink-300">
                        {b.maxAmount === null
                          ? t("painel.relatorios.faixa-ultima", { minAmount: formatBRL(b.minAmount) })
                          : t("painel.relatorios.faixa", { minAmount: formatBRL(b.minAmount), maxAmount: formatBRL(b.maxAmount) })}
                      </span>
                      <span className="font-semibold text-white">{formatBRL(b.raisedAmount)}</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-4">
                      <div className="h-2 flex-1">
                        <div className="h-full rounded-r-sm bg-brand-400" style={{ width: `${largestBand ? (toNumber(b.raisedAmount) / largestBand) * 100 : 0}%` }} />
                      </div>
                      <span className="text-xs text-ink-400">
                        {t("painel.relatorios.doacoes")}: {b.donations}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <CardHeader icon={<Trophy className="size-5" />} title={t("painel.relatorios.maiores-doadores")} description={t("painel.relatorios.maiores-doadores-ajuda")} />
              {r.topDonors.length ? <DonorList donors={r.topDonors} /> : <p className="text-sm text-ink-400">{t("painel.relatorios.sem-doadores")}</p>}
            </Card>
          </div>
        </>
      )}
    </>
  );
}

function Figure({ label, value, large, children }: { label: string; value: string; large?: boolean; children?: ReactNode }) {
  return (
    <div>
      <p className="text-sm text-ink-400">{label}</p>
      <p className={cn("mt-1 font-display font-extrabold text-white", large ? "text-4xl" : "text-2xl")}>{value}</p>
      {children && <p className="mt-1.5 text-xs text-ink-400">{children}</p>}
    </div>
  );
}

function Detail({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div className="text-sm">
      <p className="text-ink-400">{label}</p>
      <p className="font-semibold text-ink-100">{formatBRL(value)}</p>
      {children && <p className="mt-1 text-xs text-ink-400">{children}</p>}
    </div>
  );
}
