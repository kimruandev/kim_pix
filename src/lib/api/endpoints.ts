import { api, request, resetCsrf, type DownloadedFile } from "./client";
import type * as T from "./types";

const V1 = "/api/v1";

/** The multipart body of the upload endpoints. */
function upload(file: Blob) {
  const form = new FormData();
  form.append("file", file);
  return form;
}

export type LoginResult =
  | { kind: "done"; me: T.MeResponse }
  | { kind: "mfa"; challenge: T.MfaChallengeResponse };

export const auth = {
  providers: () => api<T.ProvidersResponse>(`${V1}/auth/providers`),
  register: (body: T.Register) => api<T.MessageResponse>(`${V1}/auth/register`, { method: "POST", body }),

  async login(body: T.Login): Promise<LoginResult> {
    const res = await request<T.MeResponse | T.MfaChallengeResponse>(`${V1}/auth/login`, { method: "POST", body });
    resetCsrf();
    return res.status === 202
      ? { kind: "mfa", challenge: res.data as T.MfaChallengeResponse }
      : { kind: "done", me: res.data as T.MeResponse };
  },

  async logout() {
    await api<void>(`${V1}/auth/logout`, { method: "POST" });
    resetCsrf();
  },

  pendingMfa: () => api<T.MfaChallengeResponse>(`${V1}/auth/mfa`),
  async verifyMfa(body: T.MfaCode) {
    const me = await api<T.MeResponse>(`${V1}/auth/mfa/verify`, { method: "POST", body });
    resetCsrf();
    return me;
  },
  resendMfaEmailCode: () => api<void>(`${V1}/auth/mfa/email-code`, { method: "POST" }),

  confirmEmail: (body: T.Token) => api<void>(`${V1}/auth/email-verification/confirm`, { method: "POST", body }),
  /** Answers how many seconds to wait before asking for another e-mail. */
  resendEmailVerification: async () => (await request<void>(`${V1}/auth/email-verification/resend`, { method: "POST" })).retryAfter,

  requestPasswordReset: (body: T.PasswordResetRequest) =>
    api<T.MessageResponse>(`${V1}/auth/password-reset`, { method: "POST", body }),
  confirmPasswordReset: (body: T.PasswordResetConfirm) =>
    api<void>(`${V1}/auth/password-reset/confirm`, { method: "POST", body }),
};

export const me = {
  get: () => api<T.MeResponse>(`${V1}/me`),
  update: (body: T.UpdateMe) => api<T.MeResponse>(`${V1}/me`, { method: "PATCH", body }),
  setRanking: (showInRankings: boolean) => api<T.MeResponse>(`${V1}/me/ranking`, { method: "PUT", body: { showInRankings } }),
  confirmAge: () => api<T.MeResponse>(`${V1}/me/age-confirmation`, { method: "POST" }),
  changePassword: (body: T.NewPassword) => api<void>(`${V1}/me/password`, { method: "PUT", body }),

  stepUpStatus: () => api<T.StepUpStatus>(`${V1}/me/step-up`),
  stepUpVerify: (body: T.MfaCode) =>
    api<T.StepUpStatus>(`${V1}/me/step-up`, { method: "POST", body, noStepUp: true }),
  stepUpSendEmailCode: () => api<void>(`${V1}/me/step-up/email-code`, { method: "POST", noStepUp: true }),
};

export const mfa = {
  status: () => api<T.MfaStatusResponse>(`${V1}/me/mfa`),
  enableEmail: () => api<T.MfaStatusResponse>(`${V1}/me/mfa/email`, { method: "POST" }),
  disable: () => api<void>(`${V1}/me/mfa`, { method: "DELETE" }),
  startTotp: () => api<T.TotpSetupResponse>(`${V1}/me/mfa/totp`, { method: "POST" }),
  confirmTotp: (body: T.MfaCode) => api<T.RecoveryCodesResponse>(`${V1}/me/mfa/totp/confirm`, { method: "POST", body }),
  regenerateRecoveryCodes: () => api<T.RecoveryCodesResponse>(`${V1}/me/mfa/recovery-codes`, { method: "POST" }),
};

export const publicApi = {
  texts: () => api<T.Texts>(`${V1}/public/texts`, { query: { locale: "pt-BR" } }),
  formRules: () => api<T.FormRules>(`${V1}/public/form-rules`),
  platformInfo: () => api<T.PlatformInfoResponse>(`${V1}/public/platform-info`),
  recipient: (slug: string) => api<T.PublicRecipientResponse>(`${V1}/public/recipients/${encodeURIComponent(slug)}`),
  /** With the amount, the backend says which voices it unlocks and which one reads by default. */
  voices: (slug: string, amount: string, signal?: AbortSignal) =>
    api<T.PublicVoice[]>(`${V1}/public/recipients/${encodeURIComponent(slug)}/voices`, { query: { amount }, signal }),
  quote: (slug: string, amount: string, donorPaysFee: boolean, signal?: AbortSignal) =>
    api<T.RecipientFeeQuote>(`${V1}/public/recipients/${encodeURIComponent(slug)}/quote`, {
      query: { amount, donorPaysFee: String(donorPaysFee) },
      signal,
    }),
  goal: (slug: string) => api<T.PublicGoalResponse>(`${V1}/public/recipients/${encodeURIComponent(slug)}/goal`),
  /** Without a period, the backend picks it. */
  ranking: (slug: string, period?: T.RankingPeriod) =>
    api<T.PublicRankingResponse>(`${V1}/public/recipients/${encodeURIComponent(slug)}/ranking`, { query: { period } }),
  feeQuote: (amount: string, signal?: AbortSignal) => api<T.FeeQuote>(`${V1}/public/fee-quote`, { query: { amount }, signal }),
  /** Without a version, the current one. */
  terms: (document: T.TermsDocument, version?: string) => api<T.TermsResponse>(`${V1}/public/terms/${document}`, { query: { version } }),
};

export const donations = {
  create: (body: T.CreateDonation) => api<T.Donation>(`${V1}/public/donations`, { method: "POST", body }),
  /** Sends a recording. The token it answers goes in audioUploadToken. */
  uploadAudio: (slug: string, audio: Blob) =>
    api<T.AudioUpload>(`${V1}/public/recipients/${encodeURIComponent(slug)}/audio-messages`, { method: "POST", body: upload(audio) }),
  get: (token: string) => api<T.Donation>(`${V1}/public/donations/${encodeURIComponent(token)}`),
};

export const recipients = {
  activation: () => api<T.ActivationStatusResponse>(`${V1}/recipients/activation`),
  activate: (body: T.ActivateRecipient) => api<T.RecipientResponse>(`${V1}/recipients`, { method: "POST", body }),
  me: () => api<T.RecipientResponse>(`${V1}/recipients/me`),
  update: (body: T.UpdateRecipient) => api<T.RecipientResponse>(`${V1}/recipients/me`, { method: "PATCH", body }),
  setAvatar: (image: File) => api<T.RecipientResponse>(`${V1}/recipients/me/avatar`, { method: "PUT", body: upload(image) }),
  removeAvatar: () => api<T.RecipientResponse>(`${V1}/recipients/me/avatar`, { method: "DELETE" }),
  rules: () => api<T.RecipientRules>(`${V1}/recipients/me/rules`),
  changeSlug: (body: T.ChangeSlug) => api<T.RecipientResponse>(`${V1}/recipients/me/slug`, { method: "PUT", body }),
  slugAvailability: (slug: string, signal?: AbortSignal) =>
    api<T.SlugAvailabilityResponse>(`${V1}/recipients/slug-availability`, { query: { slug }, signal }),
};

const RM = `${V1}/recipients/me`;

export const wallet = {
  balance: () => api<T.RecipientBalance>(`${RM}/balance`),
  verification: () => api<T.VerificationResponse>(`${RM}/verification`),
  startVerification: () => api<T.VerificationResponse>(`${RM}/verification`, { method: "POST" }),
  pixKey: () => api<T.PixKeyResponse>(`${RM}/pix-key`),
  changePixKey: (body: T.ChangePixKey) => api<T.PixKeyResponse>(`${RM}/pix-key`, { method: "PUT", body }),
  payouts: () => api<T.PayoutsResponse>(`${RM}/payouts`),
  payout: (id: string) => api<T.PayoutView>(`${RM}/payouts/${id}`),
  requestPayout: (amount: string, idempotencyKey: string) =>
    api<T.PayoutView>(`${RM}/payouts`, { method: "POST", body: { amount }, headers: { "Idempotency-Key": idempotencyKey } }),
};

export const settings = {
  blockedTerms: () => api<T.BlockedTermsResponse>(`${RM}/blocked-terms`),
  saveBlockedTerms: (body: T.BlockedTerms) => api<T.BlockedTermsResponse>(`${RM}/blocked-terms`, { method: "PUT", body }),
  voices: () => api<T.RecipientVoice[]>(`${RM}/voices`),
  saveVoices: (enabledVoiceIds: string[]) => api<T.RecipientVoice[]>(`${RM}/voices`, { method: "PUT", body: { enabledVoiceIds } }),
};

export const goals = {
  list: () => api<T.Goals>(`${RM}/goals`),
  create: (body: T.SaveGoal) => api<T.Goal>(`${RM}/goals`, { method: "POST", body }),
  update: (id: string, body: T.SaveGoal) => api<T.Goal>(`${RM}/goals/${id}`, { method: "PUT", body }),
  finish: (id: string) => api<T.Goal>(`${RM}/goals/${id}/finish`, { method: "POST" }),
};

/** Without dates, the backend picks the period. It answers the one it used. */
export const reports = {
  report: (filters: T.ReportFilters, signal?: AbortSignal) => api<T.CreatorReport>(`${RM}/report`, { query: { ...filters }, signal }),
  donations: (filters: T.HistoryFilters, cursor?: string, signal?: AbortSignal) =>
    api<T.DonationHistory>(`${RM}/donations`, { query: { ...filters, cursor }, signal }),
  exportDonations: (filters: T.HistoryFilters) =>
    api<DownloadedFile>(`${RM}/donations/export`, { query: { ...filters }, file: true, headers: { Accept: "text/csv, application/problem+json" } }),
};

export const overlay = {
  get: () => api<T.OverlayResponse>(`${RM}/overlay`),
  setDuration: (alertDurationSeconds: number | null) =>
    api<T.OverlayResponse>(`${RM}/overlay`, { method: "PATCH", body: { alertDurationSeconds } }),
  setAppearance: (body: T.AlertAppearance) => api<T.OverlayResponse>(`${RM}/overlay/appearance`, { method: "PUT", body }),
  resetAppearance: () => api<T.OverlayResponse>(`${RM}/overlay/appearance`, { method: "DELETE" }),
  newSecret: () => api<T.OverlaySecretResponse>(`${RM}/overlay/secret`, { method: "POST" }),
  testAlert: () => api<void>(`${RM}/overlay/test-alert`, { method: "POST" }),
};

export const ALERTS_STREAM = `${RM}/alerts/stream`;

const alertAction = (path: string) => api<T.AlertQueueState>(`${RM}/alerts/${path}`, { method: "POST" });
export const alerts = {
  state: () => api<T.AlertQueueState>(`${RM}/alerts`),
  pause: () => alertAction("pause"),
  resume: () => alertAction("resume"),
  clear: () => alertAction("clear"),
  muteVoice: () => alertAction("mute-voice"),
  unmuteVoice: () => alertAction("unmute-voice"),
  skip: (id: string) => alertAction(`${id}/skip`),
  replay: (id: string) => alertAction(`${id}/replay`),
  approve: (id: string) => alertAction(`${id}/approve`),
  reject: (id: string) => alertAction(`${id}/reject`),
  /** The donor's recording, for the creator to listen to. */
  audioUrl: (id: string) => `${RM}/alerts/${id}/audio`,
};

export const admin = {
  ledger: () => api<T.LedgerOverview>(`${V1}/admin/ledger`),
  reconciliations: () => api<T.LedgerReconciliation[]>(`${V1}/admin/ledger/reconciliations`),
  reconcile: () => api<T.LedgerReconciliation>(`${V1}/admin/ledger/reconciliations`, { method: "POST" }),
  voices: () => api<T.AdminVoice[]>(`${V1}/admin/voices`),
  createVoice: (body: T.AdminVoiceCreate) => api<T.AdminVoice>(`${V1}/admin/voices`, { method: "POST", body }),
  updateVoice: (id: string, body: T.AdminVoiceUpdate) => api<T.AdminVoice>(`${V1}/admin/voices/${id}`, { method: "PATCH", body }),
  removeAvatar: (slug: string) => api<void>(`${V1}/admin/recipients/${encodeURIComponent(slug)}/avatar`, { method: "DELETE" }),
  voiceSampleUrl: (id: string) => `${V1}/admin/voices/${id}/sample`,
};

/** Backend simulators. They only exist when platform-info says testMode: true. */
export const simulator = {
  payCharge: (txid: string, amount?: string) =>
    api<unknown>(`${V1}/dev/pix/charges/${encodeURIComponent(txid)}/pay`, { method: "POST", body: amount ? { amount } : undefined }),
  med: (txid: string, amount?: string) =>
    api<T.SimulatedRefund>(`${V1}/dev/pix/charges/${encodeURIComponent(txid)}/med`, { method: "POST", body: amount ? { amount } : undefined }),
  registerKey: (body: T.KeyRegistrationRequest) => api<T.RegisteredKey>(`${V1}/dev/pix/keys`, { method: "POST", body }),
  failTransfer: (id: string) => api<unknown>(`${V1}/dev/pix/transfers/${id}/complete`, { method: "POST", body: { result: "FAILED" } }),
  completeKyc: (reference: string, result: T.SimulatedKycResult) =>
    api<unknown>(`${V1}/dev/kyc/verifications/${encodeURIComponent(reference)}/complete`, { method: "POST", body: { result } }),
};
