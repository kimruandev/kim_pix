"use client";

import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { usePayouts } from "@/lib/api/queries";
import { formatDate } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const DAY = 24 * 60 * 60 * 1000;
/** From here on the reminder gets stronger. */
const URGENT_DAYS = 7;

/**
 * Reminder on every dashboard page while the creator has donations at stake and no verified identity.
 * The backend decides: verificationDeadline is null when there is nothing to remind about.
 */
export function VerificationReminder() {
  const { data } = usePayouts();
  const now = useNow(60_000);
  const deadline = data?.verificationDeadline;
  if (!deadline) return null;

  const daysLeft = Math.max(0, Math.ceil((new Date(deadline).getTime() - now) / DAY));
  const urgent = daysLeft <= URGENT_DAYS;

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
        <strong className="font-bold">{daysLeft === 0 ? "O prazo acaba hoje." : daysLeft === 1 ? "Falta 1 dia." : `Faltam ${daysLeft} dias.`}</strong>
      )}
      <span>
        Verifique sua identidade até <strong className="font-semibold">{formatDate(deadline)}</strong> para poder sacar. Depois disso, ou se a
        verificação for reprovada, as doações voltam aos doadores.
      </span>
      <Link href="/painel/verificacao" className="font-semibold underline-offset-4 hover:underline">
        Verificar agora
      </Link>
    </div>
  );
}
