import { cn } from "@/lib/utils";

/** A few options side by side, with the chosen one highlighted. */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: { value: V; label: string }[];
  value: V | undefined;
  onChange: (value: V) => void;
  label?: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("flex w-fit flex-wrap gap-1 rounded-xl bg-ink-950/70 p-1", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn("rounded-lg px-3 py-1 text-xs font-semibold transition", o.value === value ? "bg-brand-400 text-ink-950" : "text-ink-300 hover:text-white")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
