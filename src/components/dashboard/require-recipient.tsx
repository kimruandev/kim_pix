"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { errorText } from "@/lib/api/client";
import { useRecipientMe } from "@/lib/api/queries";

/** For pages that only make sense with a creator profile: without one, goes to the activation. */
export function RequireRecipient({ children }: { children: ReactNode }) {
  const router = useRouter();
  const recipient = useRecipientMe();
  const missing = recipient.isSuccess && !recipient.data;
  useEffect(() => {
    if (missing) router.replace("/painel/ativar");
  }, [missing, router]);

  if (recipient.data) return children;
  if (recipient.isError) return <FormError>{errorText(recipient.error)}</FormError>;
  return <Skeleton className="h-72 rounded-2xl" />;
}
