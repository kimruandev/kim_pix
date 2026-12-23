"use client";

import type { ComponentProps } from "react";
import { maskMoney } from "@/lib/format";
import { useFormRules } from "@/lib/texts/provider";
import { cn } from "@/lib/utils";
import { Input } from "./form";

/** Every price field: "R$" and a mask that fills the cents first. Only the size is limited here; the backend decides what is valid. */
export function MoneyInput({
  value,
  onChange,
  wrapperClassName,
  className,
  ...props
}: { value: string; onChange: (masked: string) => void; wrapperClassName?: string } & Omit<ComponentProps<typeof Input>, "value" | "onChange">) {
  const largest = useFormRules().donationAmount.max;
  return (
    <div className={cn("relative", wrapperClassName)}>
      <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-sm font-semibold text-ink-400">R$</span>
      <Input
        inputMode="numeric"
        placeholder="0,00"
        onFocus={(e) => e.target.select()} // typing replaces the amount instead of adding digits to it
        className={cn("pl-11", className)}
        {...props}
        value={value}
        onChange={(e) => onChange(maskMoney(e.target.value, largest))}
      />
    </div>
  );
}
