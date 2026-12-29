"use client";

import { useEffect, useState } from "react";
import { isApiError } from "@/lib/api/client";

/**
 * Seconds left of the wait the backend asked for with 429 too-many-requests. That limit is for the whole
 * network, so sending again before it ends only fails again. Other limits (such as wrong passwords for
 * one e-mail) are left out: another e-mail may work at once.
 */
export function useRetryWait(error: Error | null): number {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    const seconds = isApiError(error, "too-many-requests") ? (error.problem.retryAfterSeconds ?? 0) : 0;
    setLeft(seconds);
    if (!seconds) return;
    const until = Date.now() + seconds * 1000;
    const id = setInterval(() => {
      const now = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setLeft(now);
      if (!now) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [error]);
  return left;
}
