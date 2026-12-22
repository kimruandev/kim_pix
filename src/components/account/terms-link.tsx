"use client";

import { useState, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { Markdown } from "@/components/ui/markdown";
import { Modal } from "@/components/ui/modal";
import { errorText } from "@/lib/api/client";
import { useTerms } from "@/lib/api/queries";
import type { TermsDocument } from "@/lib/api/types";
import { useT } from "@/lib/texts/provider";

/**
 * Opens a legal text served by the backend, in one version or the current one.
 * Without children the link shows the document's own title (its first Markdown heading).
 */
export function TermsLink({ document, version, children }: { document: TermsDocument; version?: string; children?: ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const terms = useTerms(document, version, open || !children);
  const heading = terms.data?.content.match(/^# (.+)$/m)?.[1];
  if (!children && !heading) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="font-semibold text-brand-300 hover:underline">
        {children ?? heading}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={heading ?? children}
        description={terms.data && t("components.account.recipient-terms.versao", { version: terms.data.version })}
      >
        <div className="max-h-[60dvh] overflow-y-auto pr-2">
          {terms.data ? <Markdown>{terms.data.content}</Markdown> : terms.isError ? <FormError>{errorText(terms.error)}</FormError> : <Skeleton className="h-60" />}
        </div>
      </Modal>
    </>
  );
}
