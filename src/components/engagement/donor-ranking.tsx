"use client";

import { Trophy } from "lucide-react";
import { useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { useRanking } from "@/lib/api/queries";
import type { MeResponse, PublicRankingResponse, RankedDonor, RankingPeriod } from "@/lib/api/types";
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

  return (
    <section aria-labelledby="ranking" className="mt-4 rounded-2xl border border-white/8 bg-ink-900/70 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="ranking" className="flex items-center gap-2 font-display text-lg font-bold text-white">
          <Trophy className="size-4.5 text-brand-300" />
          {t("components.donation.donor-ranking.maiores-doadores")}
        </h2>
        <Segmented options={PERIODS.map((p) => ({ value: p, label: t.code("RankingPeriod", p) }))} value={period ?? data.period} onChange={setPeriod} />
      </div>
      <div className={cn("mt-4 text-sm transition-opacity", isPlaceholderData && "opacity-60")}>
        {data.donors.length ? <DonorList donors={data.donors} /> : <p className="text-ink-400">{t("components.donation.donor-ranking.vazio")}</p>}
      </div>
      <Notice viewer={data.viewer} accountName={me?.displayName} anonymous={anonymous} />
    </section>
  );
}

export function DonorList({ donors }: { donors: RankedDonor[] }) {
  return (
    <ol className="space-y-2.5 text-sm">
      {donors.map((d) => (
        <li key={d.position} className="flex items-center gap-3">
          <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold", d.position === 1 ? "bg-brand-400 text-ink-950" : "bg-white/8 text-ink-100")}>{d.position}</span>
          <span className="min-w-0 flex-1 truncate font-medium text-white">{d.displayName}</span>
          <span className="font-semibold text-brand-300">{formatBRL(d.amount)}</span>
        </li>
      ))}
    </ol>
  );
}

/** Whether this person's donations count, as the backend answers it. Only the name being typed is known just here. */
function Notice({ viewer, accountName, anonymous }: { viewer: PublicRankingResponse["viewer"]; accountName?: string; anonymous: boolean }) {
  const t = useT();
  const text = () => {
    switch (viewer) {
      case "SIGNED_OUT":
        return t("components.donation.donor-ranking.entre-na-conta");
      case "OWN_PAGE":
        return t("components.donation.donor-ranking.propria-pagina");
      case "HIDDEN":
        return t("components.donation.donor-ranking.fora-do-ranking");
      case "EMAIL_UNCONFIRMED":
        return t("components.donation.donor-ranking.confirme-o-e-mail");
      case "ELIGIBLE":
        if (anonymous) return t("components.donation.donor-ranking.preencha-o-nome");
        return accountName && t("components.donation.donor-ranking.nome-da-conta", { displayName: accountName });
    }
  };
  const shown = text();
  return shown ? <p className="mt-4 border-t border-white/8 pt-3 text-xs text-ink-400">{shown}</p> : null;
}
