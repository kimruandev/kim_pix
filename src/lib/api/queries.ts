"use client";

import { useQuery } from "@tanstack/react-query";
import { isApiError } from "./client";
import { me, mfa, publicApi, recipients } from "./endpoints";

export const qk = {
  me: ["me"] as const,
  mfa: ["me", "mfa"] as const,
  stepUp: ["me", "step-up"] as const,
  platform: ["platform-info"] as const,
  providers: ["auth", "providers"] as const,
  publicRecipient: (slug: string) => ["public-recipient", slug] as const,
  recipient: ["recipient", "me"] as const,
  activation: ["recipient", "activation"] as const,
  rules: ["recipient", "rules"] as const,
};

/** Signed-in account, or null when there is no session (401). */
export function useMe() {
  return useQuery({
    queryKey: qk.me,
    queryFn: async () => {
      try {
        return await me.get();
      } catch (e) {
        if (isApiError(e) && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 60_000,
    // Coming back to the tab re-checks the session, so an expired one is noticed right away.
    refetchOnWindowFocus: true,
  });
}

export function useMfaStatus() {
  return useQuery({ queryKey: qk.mfa, queryFn: mfa.status });
}

export function usePlatformInfo() {
  return useQuery({ queryKey: qk.platform, queryFn: publicApi.platformInfo, staleTime: 10 * 60_000 });
}

/** Creator profile, or null when the account is not a creator (404 not-a-recipient). */
export function useRecipientMe(enabled = true) {
  return useQuery({
    queryKey: qk.recipient,
    enabled,
    queryFn: async () => {
      try {
        return await recipients.me();
      } catch (e) {
        if (isApiError(e) && e.status === 404) return null;
        throw e;
      }
    },
  });
}

export function useActivationStatus() {
  return useQuery({ queryKey: qk.activation, queryFn: recipients.activation });
}

export function useRecipientRules(enabled = true) {
  return useQuery({ queryKey: qk.rules, queryFn: recipients.rules, enabled });
}
