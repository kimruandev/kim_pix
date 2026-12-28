"use client";

import { Trophy } from "lucide-react";
import { useState } from "react";
import { useRanking } from "@/lib/api/queries";
import type { MeResponse, RankingPeriod } from "@/lib/api/types";
import { formatBRL } from "@/lib/format";
import { useT } from "@/lib/texts/provider";
import { cn } from "@/lib/utils";

const PERIODS: RankingPeriod[] = ["WEEK", "MONTH", "ALL"];

/** The creator's biggest donors, in the backend's order. `me` is undefined while the session is being checked. */
export function DonorRanking({ slug, me, anonymous }: { slug: string; me: MeResponse | null | undefined; anonymous: boolean }) {
  const t = useT();
  const [period, setPeriod] = useState<RankingPeriod>();
  const { data, isPlaceholderData } = useRanking(slug, period);
  if (!data) return null;
  const selected = period ?? data.period;

  return (
    <section aria-labelledby="ranking" className="mt-4 rounded-2xl border border-white/8 bg-ink-900/70 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="ranking" className="flex items-center gap-2 font-display text-lg font-bold text-white">
          <Trophy className="size-4.5 text-brand-300" />
          {t("components.donation.donor-ranking.maiores-doadores")}
        </h2>
        <div className="flex gap-1 rounded-xl bg-ink-950/70 p-1">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={p === selected}
              onClick={() => setPeriod(p)}
              className={cn("cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition", p === selected ? "bg-brand-400 text-ink-950" : "text-ink-300 hover:text-white")}
            >
              {t.code("RankingPeriod", p)}
            </button>
          ))}
        </div>
      </div>
      <div className={cn("mt-4 text-sm transition-opacity", isPlaceholderData && "opacity-60")}>
        {data.donors.length ? (
          <ol className="space-y-2.5">
            {data.donors.map((d) => (
              <li key={d.position} className="flex items-center gap-3">
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold", d.position === 1 ? "bg-brand-400 text-ink-950" : "bg-white/8 text-ink-100")}>{d.position}</span>
                <span className="min-w-0 flex-1 truncate font-medium text-white">{d.displayName}</span>
                <span className="font-semibold text-brand-300">{formatBRL(d.amount)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-ink-400">{t("components.donation.donor-ranking.vazio")}</p>
        )}
      </div>
      <Notice me={me} anonymous={anonymous} />
    </section>
  );
}

/** What is missing for this donation to count. The backend decides who is in the ranking; this only explains it. */
function Notice({ me, anonymous }: { me: MeResponse | null | undefined; anonymous: boolean }) {
  const t = useT();
  if (me === undefined || me?.showInRankings === false) return null;
  const text = !me
    ? t("components.donation.donor-ranking.entre-na-conta")
    : !me.emailVerified
      ? t("components.donation.donor-ranking.confirme-o-e-mail")
      : anonymous
        ? t("components.donation.donor-ranking.preencha-o-nome")
        : t("components.donation.donor-ranking.nome-da-conta", { displayName: me.displayName });
  return <p className="mt-4 border-t border-white/8 pt-3 text-xs text-ink-400">{text}</p>;
}
