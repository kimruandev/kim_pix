"use client";

import { motion } from "motion/react";
import { usePublicGoal } from "@/lib/api/queries";
import type { PublicGoal } from "@/lib/api/types";
import { formatBRL, formatDateTime } from "@/lib/format";
import { useT } from "@/lib/texts/provider";
import { cn } from "@/lib/utils";

/** A goal and its progress. Every number comes ready from the backend; past 100%, only the width of the bar is limited. */
export function GoalBar({ goal: g, large, className }: { goal: PublicGoal; large?: boolean; className?: string }) {
  const t = useT();
  const width = Math.min(100, Math.max(0, g.percentage));
  return (
    <div className={cn("rounded-2xl border border-brand-400/25 bg-ink-900/92", large ? "px-5 py-3.5" : "p-4", className)}>
      <div className="flex items-baseline justify-between gap-4">
        <p className={cn("min-w-0 truncate font-display font-bold text-white", large ? "text-2xl" : "text-lg")} title={g.title}>
          <span className="sr-only">{t("components.donation.donation-goal.meta")}: </span>
          {g.title}
        </p>
        <span className={cn("shrink-0 font-display font-extrabold text-brand-300", large ? "text-2xl" : "text-lg")}>{g.percentage}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={g.title}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={width}
        aria-valuetext={`${g.percentage}%`}
        className={cn("overflow-hidden rounded-full bg-white/10", large ? "my-2.5 h-4" : "my-2.5 h-3")}
      >
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-brand-400 to-volt-500"
          initial={false}
          animate={{ width: `${width}%` }}
          transition={{ type: "spring", bounce: 0, duration: 0.8 }}
        />
      </div>
      <div className={cn("flex flex-wrap justify-between gap-x-4 gap-y-1 text-ink-300", large ? "text-lg" : "text-sm")}>
        <span className="font-semibold text-ink-100">
          {t("components.donation.donation-goal.arrecadado", { raisedAmount: formatBRL(g.raisedAmount), targetAmount: formatBRL(g.targetAmount) })}
        </span>
        <span className={g.reached ? "font-semibold text-brand-300" : undefined}>
          {g.reached ? t("components.donation.donation-goal.batida") : t("components.donation.donation-goal.faltam", { remainingAmount: formatBRL(g.remainingAmount) })}
        </span>
      </div>
      {/* The bar on stream has a fixed height, with no room for the date. */}
      {g.endsAt && !large && <p className="mt-1.5 text-xs text-ink-400">{t("components.donation.donation-goal.termina-em", { endsAt: formatDateTime(g.endsAt) })}</p>}
    </div>
  );
}

/** The creator's active goal on the donor's pages. Without one, nothing. */
export function DonationGoal({ slug, className }: { slug: string; className?: string }) {
  const goal = usePublicGoal(slug).data?.goal;
  return goal ? <GoalBar goal={goal} className={className} /> : null;
}
