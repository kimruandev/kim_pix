"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "./button";
import { useT } from "@/lib/texts/provider";

export function CopyButton({ text, onCopyFailed, children, ...props }: { text: string; onCopyFailed?: () => void } & Omit<React.ComponentProps<typeof Button>, "onClick">) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      {...props}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          onCopyFailed?.();
          toast.error(t("components.ui.copy-button.nao-deu-para-copiar-selecione-o"));
        }
      }}
    >
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      {copied ? t("components.ui.copy-button.copiado") : (children ?? t("components.ui.copy-button.copiar"))}
    </Button>
  );
}
