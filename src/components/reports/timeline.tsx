"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { CreatorReport } from "@/lib/api/types";
import { formatBRL, formatDay, toNumber } from "@/lib/format";
import { useT } from "@/lib/texts/provider";

type Point = CreatorReport["timeline"][number];

const axisMoney = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 });

/** The top of the axis: the next round number, so its half is round too. */
export function axisTop(largest: number) {
  if (largest <= 0) return 1;
  const unit = 10 ** Math.floor(Math.log10(largest));
  return [1, 2, 4, 5, 10].map((n) => n * unit).find((n) => n >= largest) ?? largest;
}

/** The first and last points can be incomplete weeks or months: the readout shows the days they really cover. */
const days = (p: Point) => (p.from === p.to ? formatDay(p.from) : `${formatDay(p.from)} – ${formatDay(p.to)}`);

export function Timeline({ points, groupBy }: { points: Point[]; groupBy: CreatorReport["groupBy"] }) {
  const t = useT();
  const [active, setActive] = useState<number>();
  const last = points.length - 1;
  const top = axisTop(Math.max(...points.map((p) => toNumber(p.raisedAmount))));
  const x = (i: number) => (last ? (i / last) * 100 : 50);
  const y = (p: Point) => 100 - (toNumber(p.raisedAmount) / top) * 100;
  const line = points.map((p, i) => `${x(i)},${y(p)}`).join(" ");
  const current = active === undefined ? undefined : points[active];

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(Math.min(last, Math.max(0, Math.round(((e.clientX - box.left) / box.width) * last))));
  };
  const move = (e: KeyboardEvent) => {
    const to = { ArrowLeft: (active ?? last) - 1, ArrowRight: (active ?? last) + 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setActive(Math.min(last, Math.max(0, to)));
  };
  const tick = (i: number) => formatDay(points[i].from, groupBy === "MONTH" ? { month: "short", year: "2-digit" } : { day: "2-digit", month: "2-digit" });

  return (
    <div className="relative">
      <div aria-hidden className="grid grid-cols-[auto_1fr] gap-x-3 text-xs text-ink-400">
        <div className="flex h-52 flex-col justify-between text-right tabular-nums">
          {[top, top / 2, 0].map((v) => (
            <span key={v} className="h-0 leading-0">
              {axisMoney.format(v)}
            </span>
          ))}
        </div>
        <div className="relative h-52 touch-pan-y" data-testid="plot" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setActive(undefined)}>
          {[0, 50, 100].map((v) => (
            <div key={v} className="absolute inset-x-0 h-px bg-white/8" style={{ top: `${v}%` }} />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            {last > 0 && <polygon points={`0,100 ${line} 100,100`} className="fill-brand-400/10" />}
            <polyline points={line} fill="none" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" className="stroke-brand-400 stroke-2" />
          </svg>
          {!last && <Dot x={x(0)} y={y(points[0])} />}
          {current && active !== undefined && (
            <>
              <div className="absolute inset-y-0 w-px bg-white/25" style={{ left: `${x(active)}%` }} />
              <Dot x={x(active)} y={y(current)} />
              {/* Above the plot, so it does not cover the line; shifted by its own position, so it never leaves the chart. */}
              <div
                className="pointer-events-none absolute bottom-full z-10 mb-2 w-max max-w-full rounded-xl border border-white/10 bg-ink-800 px-3.5 py-2.5 shadow-xl"
                style={{ left: `${x(active)}%`, transform: `translateX(-${x(active)}%)` }}
              >
                <p>{days(current)}</p>
                <p className="mt-0.5 text-base font-semibold text-white">{formatBRL(current.raisedAmount)}</p>
                <dl className="mt-1.5 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 [&>dd]:text-right [&>dd]:text-ink-100">
                  <dt>{t("painel.relatorios.doacoes")}</dt>
                  <dd>{current.donations}</dd>
                  <dt>{t("painel.relatorios.pago-pelos-doadores")}</dt>
                  <dd>{formatBRL(current.grossAmount)}</dd>
                  <dt>{t("painel.relatorios.taxa")}</dt>
                  <dd>{formatBRL(current.feeAmount)}</dd>
                  <dt>{t("painel.relatorios.no-seu-saldo")}</dt>
                  <dd>{formatBRL(current.netAmount)}</dd>
                </dl>
              </div>
            </>
          )}
        </div>
        <div className="relative col-start-2 mt-2 h-4">
          {[...new Set([0, Math.round(last / 2), last])].map((i) => (
            <span key={i} className="absolute whitespace-nowrap" style={{ left: `${x(i)}%`, transform: `translateX(-${x(i)}%)` }}>
              {tick(i)}
            </span>
          ))}
        </div>
      </div>
      {/* The chart by keyboard. */}
      <div
        role="slider"
        tabIndex={0}
        aria-label={t("painel.relatorios.evolucao")}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={active ?? last}
        aria-valuetext={`${days(points[active ?? last])}: ${formatBRL(points[active ?? last].raisedAmount)}`}
        onKeyDown={move}
        onFocus={() => setActive((i) => i ?? last)}
        onBlur={() => setActive(undefined)}
        className="pointer-events-none absolute inset-0 rounded-lg"
      />
      <div className="sr-only">
        <table>
          <thead>
            <tr>
              <th>{t.code("ReportGrouping", groupBy)}</th>
              <th>{t("painel.relatorios.arrecadado")}</th>
              <th>{t("painel.relatorios.doacoes")}</th>
              <th>{t("painel.relatorios.pago-pelos-doadores")}</th>
              <th>{t("painel.relatorios.taxa")}</th>
              <th>{t("painel.relatorios.no-seu-saldo")}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.from}>
                <th scope="row">{days(p)}</th>
                <td>{formatBRL(p.raisedAmount)}</td>
                <td>{p.donations}</td>
                <td>{formatBRL(p.grossAmount)}</td>
                <td>{formatBRL(p.feeAmount)}</td>
                <td>{formatBRL(p.netAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const Dot = ({ x, y }: { x: number; y: number }) => (
  <div className="absolute size-3 -translate-1/2 rounded-full border-2 border-ink-900 bg-brand-400" style={{ left: `${x}%`, top: `${y}%` }} />
);
