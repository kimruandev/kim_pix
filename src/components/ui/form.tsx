import { Check, ChevronDown } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const fieldBase =
  "w-full rounded-xl border border-white/10 bg-ink-850 px-4 text-sm text-ink-100 placeholder:text-ink-400 " +
  "transition-colors hover:border-white/20 focus:border-brand-400/70 focus:outline-none focus:ring-4 focus:ring-brand-400/10 " +
  "disabled:opacity-60 aria-invalid:border-red-400/70";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(fieldBase, "h-11", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(fieldBase, "min-h-28 py-3 leading-relaxed", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <span className={cn("relative block", className)}>
      <select className={cn(fieldBase, "h-11 appearance-none pr-10")} {...props} />
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-ink-400" />
    </span>
  );
}

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("mb-1.5 block text-sm font-medium text-ink-300", className)} {...props} />;
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label?: ReactNode;
  htmlFor?: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      {label && <Label htmlFor={htmlFor}>{label}</Label>}
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-xs text-red-300">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-ink-400">{hint}</p>
      ) : null}
    </div>
  );
}

/** Only the box toggles it: the text names the checkbox for screen readers but is not clickable. */
export function Checkbox({ className, label, ...props }: ComponentProps<"input"> & { label: ReactNode }) {
  const labelId = useId();
  return (
    <div className={cn("flex items-start gap-3 text-sm text-ink-300", className)}>
      <span className="relative mt-px grid size-4.5 shrink-0 place-items-center">
        <input
          type="checkbox"
          aria-labelledby={labelId}
          className="peer absolute inset-0 cursor-pointer appearance-none rounded-[5px] border border-white/25 bg-ink-850 transition-colors
            checked:border-brand-400 checked:bg-brand-400 hover:border-brand-400/70 focus-visible:outline-2 focus-visible:outline-offset-2
            focus-visible:outline-brand-400 disabled:cursor-not-allowed disabled:opacity-50"
          {...props}
        />
        <Check aria-hidden strokeWidth={4} className="pointer-events-none relative size-3 text-ink-950 opacity-0 peer-checked:opacity-100" />
      </span>
      <span id={labelId} className="min-w-0">
        {label}
      </span>
    </div>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
      {children}
    </div>
  );
}
