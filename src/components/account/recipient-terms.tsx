"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Skeleton } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { Markdown } from "@/components/ui/markdown";
import { Modal } from "@/components/ui/modal";
import { publicApi } from "@/lib/api/endpoints";

/** Link that opens the text of one version of the creator terms, served by the backend. */
export function RecipientTermsLink({ version, children }: { version: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const terms = useQuery({
    queryKey: ["terms", "recipient", version],
    queryFn: () => publicApi.recipientTerms(version),
    enabled: open,
    staleTime: Infinity,
  });
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="font-semibold text-brand-300 hover:underline">
        {children}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Termos para criadores" description={`Versão ${version}`}>
        <div className="max-h-[60dvh] overflow-y-auto pr-2">
          {terms.data ? (
            <Markdown>{terms.data.content}</Markdown>
          ) : terms.isError ? (
            <FormError>{terms.error.message}</FormError>
          ) : (
            <Skeleton className="h-60" />
          )}
        </div>
      </Modal>
    </>
  );
}
