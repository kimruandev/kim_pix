/**
 * Names for the KimPix API v1 types. The shapes come from openapi.d.ts, generated from
 * openapi.json (`npm run gen:api`): change the contract there, not here.
 * Money values are decimal strings with 2 places ("20.00"); dates are ISO-8601 UTC.
 */
import type { components } from "./openapi";

type S = components["schemas"];

/**
 * The contract does not list response fields as required, but the backend always sends them
 * (null when empty). Resp<> makes them required, at every level.
 */
type Resp<T> = T extends (infer U)[] ? Resp<U>[] : T extends object ? { [K in keyof T]-?: Resp<Exclude<T[K], undefined>> } : T;

/** Fields that can be null but whose schema ($ref or enum) can't say so in the contract. */
type Nullable<T, K extends keyof T> = Omit<T, K> & { [P in K]: T[P] | null };

export type MfaMethod = NonNullable<S["MfaChallengeResponse"]["method"]>;
export type PersonType = S["ActivateRecipient"]["personType"];
export type SocialNetwork = NonNullable<S["SocialLinkResponse"]["network"]>;
export type RecipientStatus = NonNullable<S["RecipientResponse"]["status"]>;

/* ------------------------------------------------------------ account */

export type ProvidersResponse = Resp<S["ProvidersResponse"]>;
export type Login = S["Login"];
export type Register = S["Register"];
export type MeResponse = Nullable<Resp<S["MeResponse"]>, "mfaMethod">;
export type MessageResponse = Resp<S["MessageResponse"]>;
export type MfaChallengeResponse = Resp<S["MfaChallengeResponse"]>;
export type MfaCode = S["MfaCode"];
export type Token = S["Token"];
export type PasswordResetRequest = S["PasswordResetRequest"];
export type PasswordResetConfirm = S["PasswordResetConfirm"];
export type NewPassword = S["NewPassword"];
export type UpdateMe = S["UpdateMe"];
export type MfaStatusResponse = Nullable<Resp<S["MfaStatusResponse"]>, "method">;
export type TotpSetupResponse = Resp<S["TotpSetupResponse"]>;
export type RecoveryCodesResponse = Resp<S["RecoveryCodesResponse"]>;
export type StepUpStatus = Resp<S["StepUpStatus"]>;

/* ------------------------------------------------------------ public */

export type PlatformInfoResponse = Resp<S["PlatformInfoResponse"]>;
export type FeeQuote = Resp<S["FeeQuote"]>;
export type RecipientFeeQuote = Resp<S["RecipientFeeQuote"]>;
export type AttachmentOptions = RecipientFeeQuote["attachments"];
export type TermsResponse = Resp<S["TermsResponse"]>;
export type PublicRecipientResponse = Resp<S["PublicRecipientResponse"]>;
export type SocialLinkRequest = Required<S["SocialLinkRequest"]>;
export type SocialLinkResponse = Resp<S["SocialLinkResponse"]>;
export type PublicVoice = Resp<S["PublicVoice"]>;
export type TermsDocument = "recipient" | "donor" | "privacy";
export type Texts = Resp<S["Texts"]>;
/** Only the limits a field has are sent. */
export type FormRule = S["FormRule"];
export type FormRules = Required<S["FormRules"]>;

export type PublicGoal = Resp<S["PublicGoal"]>;
export type PublicGoalResponse = Nullable<Resp<S["PublicGoalResponse"]>, "goal">;
export type PublicRankingResponse = Resp<S["PublicRankingResponse"]>;
export type RankingPeriod = PublicRankingResponse["period"];
export type RankedDonor = PublicRankingResponse["donors"][number];

export type CreateDonation = S["CreateDonation"];
export type Donation = Nullable<Resp<S["Donation"]>, "pix" | "youtube">;
export type AudioUpload = Resp<S["AudioUpload"]>;
export type DonationStatus = Donation["status"];

/* ------------------------------------------------------------ creator */

export type ActivateRecipient = S["ActivateRecipient"];
export type ActivationStatusResponse = Resp<S["ActivationStatusResponse"]>;
export type ActivationRequirement = ActivationStatusResponse["requirements"][number]["code"];
export type RecipientResponse = Resp<S["RecipientResponse"]>;
export type UpdateRecipient = S["UpdateRecipient"];
export type ChangeSlug = S["ChangeSlug"];
export type SlugAvailabilityResponse = Nullable<Resp<S["SlugAvailabilityResponse"]>, "reason">;
export type RecipientRules = Resp<S["RecipientRules"]>;
export type RecipientBalance = Resp<S["RecipientBalance"]>;
export type BlockedTerms = S["BlockedTerms"];
export type BlockedTermsResponse = Resp<S["BlockedTermsResponse"]>;

export type VerificationAttempt = Resp<S["VerificationAttempt"]>;
export type VerificationResponse = Nullable<Resp<S["VerificationResponse"]>, "latest">;

export type PixKeyType = S["ChangePixKey"]["type"];
export type ChangePixKey = S["ChangePixKey"];
export type PixKeyView = Resp<S["PixKeyView"]>;
export type PixKeyResponse = Nullable<Resp<S["PixKeyResponse"]>, "current">;

export type PayoutView = Resp<S["PayoutView"]>;
export type PayoutsResponse = Nullable<Resp<S["PayoutsResponse"]>, "pixKey" | "verificationReminder">;
export type PayoutBlocker = PayoutsResponse["blockers"][number];

export type RecipientVoice = Resp<S["RecipientVoice"]>;

export type Goal = Resp<S["Goal"]>;
export type Goals = Nullable<Resp<S["Goals"]>, "active">;
export type SaveGoal = S["SaveGoal"];

export type CreatorReport = Nullable<Resp<S["CreatorReport"]>, "bestTime">;
export type ReportGrouping = CreatorReport["groupBy"];
export interface ReportFilters {
  from?: string;
  to?: string;
  groupBy?: ReportGrouping;
}
export type ReceivedDonation = Nullable<Resp<S["ReceivedDonation"]>, "youtube">;
export type DonationHistory = Omit<Resp<S["DonationHistory"]>, "donations"> & { donations: ReceivedDonation[] };
export interface HistoryFilters {
  from?: string;
  to?: string;
  status?: ReceivedDonation["status"];
  minAmount?: string;
  maxAmount?: string;
  search?: string;
}

export type OverlayResponse = Resp<S["OverlayResponse"]>;
export type OverlaySecretResponse = Resp<S["OverlaySecretResponse"]>;
export type AlertAppearance = Resp<S["AlertAppearance"]>;
export type OverlayAlert = Nullable<Resp<S["OverlayAlert"]>, "youtube">;
export type AlertView = Nullable<Resp<S["AlertView"]>, "youtube">;
export interface AlertQueueState extends Omit<Resp<S["AlertQueueState"]>, "showing" | "queued" | "recent" | "awaitingApproval"> {
  showing: AlertView | null;
  queued: AlertView[];
  recent: AlertView[];
  /** Recorded audios the creator has to decide on. They are not in `queued`. */
  awaitingApproval: AlertView[];
}

/* ------------------------------------------------------------ admin */

export type LedgerReconciliation = Resp<S["LedgerReconciliation"]>;
export type LedgerOverview = Nullable<Resp<S["LedgerOverview"]>, "lastReconciliation">;
export type AdminVoice = Resp<S["AdminVoice"]>;
export type AdminVoiceCreate = S["AdminVoiceCreate"];
export type AdminVoiceUpdate = S["AdminVoiceUpdate"];

/* ------------------------------------------------------------ test mode (simulators) */

export type KeyRegistrationRequest = S["KeyRegistrationRequest"];
export type RegisteredKey = Resp<S["RegisteredKey"]>;
export type SimulatedKycResult = S["SimulatedResultRequest"]["result"];
export type SimulatedRefund = Resp<S["SimulatedRefund"]>;

/* ------------------------------------------------------------ errors */

/** Every stable error code in the contract. */
export type ProblemCode = S["Problem"]["code"];

/** RFC 9457 Problem Details, plus the extra members the backend adds. All optional: a proxy error has none. */
export type ProblemDetails = Partial<Omit<S["Problem"], "code">> & { code?: string };
