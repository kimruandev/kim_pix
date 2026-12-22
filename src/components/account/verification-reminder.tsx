"use client";

import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { usePayouts } from "@/lib/api/queries";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/texts/provider";

/**
 * Reminder on every dashboard page while the creator has donations at stake and no verified identity.
 * The backend decides when it shows, how many days are left and when it becomes urgent.
 */
export function VerificationReminder() {
  const t = useT();
  const { data } = usePayouts();
  const reminder = data?.verificationReminder;
  if (!reminder) return null;
  const { deadline, daysLeft, level } = reminder;
  const urgent = level === "URGENT";

  return (
    <div
      role={urgent ? "alert" : "note"}
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-6 py-3 text-sm",
        urgent ? "border-red-500/40 bg-red-500/15 text-red-100" : "border-amber-400/20 bg-amber-400/8 text-amber-200",
      )}
    >
      <AlertTriangle className="size-4 shrink-0" />
      {urgent && (
        <strong className="font-bold">{t("components.account.verification-reminder.faltam-dias", { daysLeft })}</strong>
      )}
      <span>
        {t.rich("components.account.verification-reminder.verifique-sua-identidade-ate-para-poder", { deadline: formatDate(deadline), strong: (c) => <strong className="font-semibold">{c}</strong> })}
      </span>
      <Link href="/painel/verificacao" className="font-semibold underline-offset-4 hover:underline">
        {t("components.account.verification-reminder.verificar-agora")}
      </Link>
    </div>
  );
}
