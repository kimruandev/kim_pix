"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { resetCsrf, setSessionExpiredHandler } from "@/lib/api/client";
import { qk } from "@/lib/api/queries";
import type { MeResponse } from "@/lib/api/types";
import { loginHere } from "@/lib/utils";
import { currentT } from "@/lib/texts/t";

/**
 * Sends the user to the sign-in page when the session is lost while they are signed in: the cached
 * account data is dropped, a notice is shown and, after signing in, they come back to the same screen.
 * On the public pages they only become signed out: a donation being filled in must not be lost.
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
      const inDashboard = location.pathname.startsWith("/painel");
      if (inDashboard) qc.clear();
      else qc.removeQueries({ type: "inactive" });
      qc.setQueryData(qk.me, null);
      toast.info(currentT()("components.auth.session-watcher.sua-sessao-expirou-entre-novamente-para"), { id: "session-expired" });
      if (inDashboard) router.replace(loginHere());
    });
    return () => setSessionExpiredHandler(null);
  }, [qc, router]);

  return null;
}
