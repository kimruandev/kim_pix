import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl border border-white/8 bg-ink-900/80 p-6", className)} {...props} />;
}

export function CardHeader({
  title,
  description,
  action,
  icon,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        {icon && (
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-400/10 text-brand-300">{icon}</div>
        )}
        <div>
          <h2 className="font-display text-lg font-bold text-white">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-ink-400">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

const badgeTones = {
  brand: "bg-brand-400/10 text-brand-300 border-brand-400/25",
  volt: "bg-volt-500/10 text-volt-400 border-volt-500/25",
  neutral: "bg-white/5 text-ink-300 border-white/10",
  warn: "bg-amber-400/10 text-amber-300 border-amber-400/25",
  danger: "bg-red-500/10 text-red-300 border-red-500/25",
} as const;

export function Badge({
  tone = "neutral",
  className,
  ...props
}: ComponentProps<"span"> & { tone?: keyof typeof badgeTones }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full whitespace-nowrap border px-2.5 py-0.5 text-xs font-semibold",
        badgeTones[tone],
        className,
      )}
      {...props}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-white/5", className)} />;
}
