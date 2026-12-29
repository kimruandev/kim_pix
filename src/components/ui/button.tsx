import Link from "next/link";
import { Loader2 } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const variants = {
  primary:
    "bg-brand-400 text-ink-950 hover:bg-brand-300 shadow-[0_0_24px_-4px] shadow-brand-400/60 hover:shadow-brand-300/70",
  secondary: "bg-ink-800 text-ink-100 hover:bg-ink-700 border border-white/8",
  outline: "border border-white/15 text-ink-100 hover:border-brand-400/60 hover:bg-brand-400/5",
  ghost: "text-ink-300 hover:text-white hover:bg-white/5",
  danger: "bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25",
} as const;

const sizes = {
  sm: "h-9 px-3.5 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-13 px-7 text-base",
} as const;

type Variant = keyof typeof variants;
type Size = keyof typeof sizes;

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold tracking-wide transition-all duration-200",
    "disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer",
    variants[variant],
    sizes[size],
    className,
  );
}

type ButtonProps = ComponentProps<"button"> & { variant?: Variant; size?: Size; loading?: boolean; /** Seconds until it can be used again (see useRetryWait). */ wait?: number };

export function Button({ variant, size, loading, wait = 0, className, children, disabled, ...props }: ButtonProps) {
  return (
    <button className={buttonClass(variant, size, className)} disabled={disabled || loading || wait > 0} {...props}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
      {wait > 0 && ` (${wait} s)`}
    </button>
  );
}

type LinkButtonProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size };

export function LinkButton({ variant, size, className, ...props }: LinkButtonProps) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
