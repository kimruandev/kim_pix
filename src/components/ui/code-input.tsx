"use client";

import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { useFormRules, useT } from "@/lib/texts/provider";

/**
 * One-time code field. Accepts the numeric code from an app or e-mail, or
 * (when allowRecovery) a recovery code in the xxxxx-xxxxx format.
 */
export function CodeInput({
  allowRecovery = false,
  className,
  onChange,
  ...props
}: Omit<ComponentProps<"input">, "onChange"> & { allowRecovery?: boolean; onChange: (v: string) => void }) {
  const t = useT();
  const rules = useFormRules();
  return (
    <input
      autoComplete="one-time-code"
      inputMode={allowRecovery ? "text" : "numeric"}
      maxLength={(allowRecovery ? rules.recoveryCode : rules.oneTimeCode).maxLength}
      placeholder={allowRecovery ? t("components.ui.code-input.xxxxx-xxxxx") : "0".repeat(rules.oneTimeCode.maxLength ?? 0)}
      spellCheck={false}
      className={cn(
        "h-16 w-full rounded-2xl border border-white/10 bg-ink-850 text-center font-mono text-3xl tracking-[0.5em] text-white",
        "placeholder:text-ink-700 focus:border-brand-400/70 focus:outline-none focus:ring-4 focus:ring-brand-400/10",
        allowRecovery && "text-xl tracking-[0.2em]",
        className,
      )}
      onChange={(e) => {
        const v = allowRecovery ? e.target.value.trim().toLowerCase() : e.target.value.replace(/\D/g, "");
        onChange(v);
      }}
      {...props}
    />
  );
}
