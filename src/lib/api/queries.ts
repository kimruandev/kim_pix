"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useDebounced } from "@/lib/hooks";
import { isApiError } from "./client";
import type { FeeQuote, HistoryFilters, RankingPeriod, RecipientFeeQuote, ReportFilters, TermsDocument } from "./types";
import { admin, donations, goals, me, mfa, overlay, publicApi, recipients, reports, settings, wallet } from "./endpoints";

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
  voices: (slug: string, amount?: string) => (amount ? (["public-recipient", slug, "voices", amount] as const) : (["public-recipient", slug, "voices"] as const)),
  publicGoal: (slug: string) => ["public-recipient", slug, "goal"] as const,
  ranking: (slug: string, period?: RankingPeriod) => ["public-recipient", slug, "ranking", period ?? "default"] as const,
  terms: (document: TermsDocument, version?: string) => ["terms", document, version ?? "current"] as const,
  donation: (token: string) => ["donation", token] as const,
  balance: ["recipient", "balance"] as const,
  verification: ["recipient", "verification"] as const,
  pixKey: ["recipient", "pix-key"] as const,
  payouts: ["recipient", "payouts"] as const,
  payout: (id: string) => ["recipient", "payouts", id] as const,
  blockedTerms: ["recipient", "blocked-terms"] as const,
  recipientVoices: ["recipient", "voices"] as const,
  goals: ["recipient", "goals"] as const,
  report: (filters: ReportFilters) => ["recipient", "report", filters] as const,
  history: (filters: HistoryFilters) => ["recipient", "donations", filters] as const,
  overlay: ["recipient", "overlay"] as const,
  alerts: ["recipient", "alerts"] as const,
  ledger: ["admin", "ledger"] as const,
  reconciliations: ["admin", "ledger", "reconciliations"] as const,
  adminVoices: ["admin", "voices"] as const,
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

/** The public address of a creator's page, without https://, to show on screen. */
export function usePageAddress() {
  const base = usePlatformInfo().data?.donationPageBaseUrl ?? "";
  return (slug: string) => base.replace(/^https?:\/\//, "") + slug;
}

/** Terms text. Without a version, the current one. */
export function useTerms(document: TermsDocument, version?: string, enabled = true) {
  return useQuery({ queryKey: qk.terms(document, version), queryFn: () => publicApi.terms(document, version), enabled, staleTime: 5 * 60_000 });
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

/** Fee quote, always computed by the backend, 300 ms after the last change. Pass slug for a creator's page. */
export function useQuote({ slug, amount, donorPaysFee = false, enabled = true }: { slug?: string; amount: string; donorPaysFee?: boolean; enabled?: boolean }) {
  const debounced = useDebounced(amount, 300);
  const q = useQuery({
    queryKey: ["quote", slug ?? null, debounced, donorPaysFee],
    // Only a creator's quote says what can be attached.
    queryFn: ({ signal }): Promise<FeeQuote & Partial<Pick<RecipientFeeQuote, "attachments">>> =>
      slug ? publicApi.quote(slug, debounced, donorPaysFee, signal) : publicApi.feeQuote(debounced, signal),
    enabled: enabled && debounced !== "", // the amount may still be loading
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
  /** The numbers on screen still belong to the previous amount. */
  return { ...q, stale: debounced !== amount || q.isPlaceholderData };
}

/** The creator's voices for an amount, 300 ms after the last change. */
export function usePublicVoices(slug: string, amount: string, enabled = true) {
  const debounced = useDebounced(amount, 300);
  return useQuery({
    queryKey: qk.voices(slug, debounced),
    queryFn: ({ signal }) => publicApi.voices(slug, debounced, signal),
    enabled,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}

/** The creator's goal, asked again when the donor comes back to the page: a donation may have been paid meanwhile. */
export function usePublicGoal(slug: string) {
  return useQuery({ queryKey: qk.publicGoal(slug), queryFn: () => publicApi.goal(slug), refetchOnWindowFocus: true });
}

/**
 * The biggest donors of a period. Like the goal, it follows the donations paid meanwhile. It also says how the
 * viewer stands, which changes with the session and the account: never fresh, so every visit asks again.
 */
export function useRanking(slug: string, period?: RankingPeriod) {
  return useQuery({
    queryKey: qk.ranking(slug, period),
    queryFn: () => publicApi.ranking(slug, period),
    staleTime: 0,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: true,
  });
}

/** A donation, asked again every 3 s while the Pix is pending. */
export function useDonation(token: string) {
  return useQuery({
    queryKey: qk.donation(token),
    queryFn: () => donations.get(token),
    refetchInterval: (q) => (q.state.data?.status === "PENDING" ? 3000 : false),
    refetchOnWindowFocus: (q) => q.state.data?.status === "PENDING",
  });
}

export const useBalance = () => useQuery({ queryKey: qk.balance, queryFn: wallet.balance });
export const usePixKey = () => useQuery({ queryKey: qk.pixKey, queryFn: wallet.pixKey });
export const usePayouts = (enabled = true) => useQuery({ queryKey: qk.payouts, queryFn: wallet.payouts, enabled });
export const useVerification = (refetchInterval: number | false = false) =>
  useQuery({ queryKey: qk.verification, queryFn: wallet.verification, refetchInterval, refetchOnWindowFocus: true });

/** One payout, asked again every 3 s until the backend says it is finished. */
export function usePayout(id: string | null) {
  return useQuery({
    queryKey: qk.payout(id ?? ""),
    queryFn: () => wallet.payout(id!),
    enabled: !!id,
    refetchInterval: (q) => (q.state.data?.finished ? false : 3000),
  });
}

export const useBlockedTerms = () => useQuery({ queryKey: qk.blockedTerms, queryFn: settings.blockedTerms });
export const useRecipientVoices = () => useQuery({ queryKey: qk.recipientVoices, queryFn: settings.voices });
export const useGoals = () => useQuery({ queryKey: qk.goals, queryFn: goals.list, refetchInterval: 15_000 });
export const useReport = (filters: ReportFilters) =>
  useQuery({ queryKey: qk.report(filters), queryFn: ({ signal }) => reports.report(filters, signal), placeholderData: keepPreviousData });

/** The donations received, one page at a time. A new filter starts again from the first page. */
export const useDonationHistory = (filters: HistoryFilters) =>
  useInfiniteQuery({
    queryKey: qk.history(filters),
    queryFn: ({ pageParam, signal }) => reports.donations(filters, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
  });

export const useOverlay = () => useQuery({ queryKey: qk.overlay, queryFn: overlay.get, refetchInterval: 10_000 });

export const useLedger = () => useQuery({ queryKey: qk.ledger, queryFn: admin.ledger });
export const useReconciliations = () => useQuery({ queryKey: qk.reconciliations, queryFn: admin.reconciliations });
export const useAdminVoices = () => useQuery({ queryKey: qk.adminVoices, queryFn: admin.voices });
