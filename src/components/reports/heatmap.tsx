"use client";

import { useState, type KeyboardEvent } from "react";
import type { CreatorReport } from "@/lib/api/types";
import { formatBRL, toNumber } from "@/lib/format";
import { useT } from "@/lib/texts/provider";
import { cn } from "@/lib/utils";

/** What came in at each hour of the week. The strongest color is the best hour, which the backend picks. */
export function Heatmap({ rows, best }: { rows: CreatorReport["heatmap"]; best: CreatorReport["bestTime"] }) {
  const t = useT();
  const [active, setActive] = useState<{ row: number; hour: number }>();
  const strongest = toNumber(best?.raisedAmount);
  const row = active && rows[active.row];
  const cell = active && row?.hours[active.hour];

  const move = (e: KeyboardEvent) => {
    const by = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!by) return;
    e.preventDefault();
    const from = active ?? { row: 0, hour: 0 };
    setActive({ row: Math.min(rows.length - 1, Math.max(0, from.row + by[0])), hour: Math.min(23, Math.max(0, from.hour + by[1])) });
  };

  return (
    <>
      <p aria-live="polite" className="mb-4 min-h-5 text-sm text-ink-300">
        {row && cell ? (
          <>
            <strong className="font-semibold text-white">{formatBRL(cell.raisedAmount)}</strong> · {t.code("DayOfWeek", row.dayOfWeek)}, {cell.hour}h · {t("painel.relatorios.doacoes")}: {cell.donations}
          </>
        ) : (
          best && t("painel.relatorios.melhor-horario", { dayOfWeek: t.code("DayOfWeek", best.dayOfWeek), hour: best.hour })
        )}
      </p>
      <div
        tabIndex={0}
        role="group"
        aria-label={t("painel.relatorios.mapa-de-calor")}
        className="relative overflow-x-auto rounded-lg p-0.5"
        onKeyDown={move}
        onFocus={(e) => e.target.matches(":focus-visible") && setActive((a) => a ?? { row: 0, hour: 0 })}
        onBlur={() => setActive(undefined)}
        onPointerLeave={() => setActive(undefined)}
      >
        <table className="w-full min-w-150 table-fixed border-separate border-spacing-0.5 text-xs text-ink-400">
          <thead>
            <tr>
              <td className="w-24" />
              {rows[0].hours.map((h) => (
                <th key={h.hour} scope="col" className="overflow-visible text-left font-normal whitespace-nowrap">
                  <span className={cn(h.hour % 3 !== 0 && "sr-only")}>{h.hour}h</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.dayOfWeek}>
                <th scope="row" className="pr-2 text-left font-normal whitespace-nowrap">
                  {t.code("DayOfWeek", r.dayOfWeek)}
                </th>
                {r.hours.map((h) => {
                  const raised = toNumber(h.raisedAmount);
                  return (
                    <td
                      key={h.hour}
                      onPointerEnter={() => setActive({ row: i, hour: h.hour })}
                      onPointerDown={() => setActive({ row: i, hour: h.hour })}
                      className={cn("relative h-6 rounded-sm bg-white/4", active?.row === i && active.hour === h.hour && "outline-2 outline-white")}
                      style={raised && strongest ? { backgroundColor: `color-mix(in oklab, var(--color-brand-400) ${15 + (raised / strongest) * 85}%, var(--color-ink-900))` } : undefined}
                    >
                      <span className="sr-only">{formatBRL(h.raisedAmount)}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
