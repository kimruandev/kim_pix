"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { resetCsrf, setSessionExpiredHandler } from "@/lib/api/client";
import { qk } from "@/lib/api/queries";
import type { MeResponse } from "@/lib/api/types";
import { currentT } from "@/lib/texts/t";

/**
 * Sends the user back to the home page when the session is lost while they are signed in:
 * the cached account data is dropped, a notice is shown and the browser goes to "/".
 * The account is set to "signed out" on the first 401, so the other requests failing at the
 * same time are ignored, and a visitor who never signed in is never redirected.
 */
export function SessionWatcher() {
  const qc = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    setSessionExpiredHandler(() => {
      if (!qc.getQueryData<MeResponse | null>(qk.me)) return;
      resetCsrf();
      qc.clear();
      qc.setQueryData(qk.me, null);
      toast.info(currentT()("components.auth.session-watcher.sua-sessao-expirou-entre-novamente-para"), { id: "session-expired" });
      router.replace("/");
    });
    return () => setSessionExpiredHandler(null);
  }, [qc, router]);

  return null;
}
