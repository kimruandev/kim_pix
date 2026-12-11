/**
 * Types for the KimPix API v1, transcribed from docs/api/openapi.json (OpenAPI 3.1).
 * Money values are decimal strings with 2 places ("20.00"); dates are ISO-8601 UTC.
 */

export type MfaMethod = "APP_TOTP" | "EMAIL_OTP";
export type PersonType = "PF" | "PJ";
export type SocialNetwork = "TWITCH" | "KICK" | "YOUTUBE" | "INSTAGRAM" | "TIKTOK" | "X";
export type RecipientStatus = "ACTIVE" | "VERIFIED" | "SUSPENDED" | "REJECTED" | (string & {});

export interface CsrfResponse {
  headerName?: string;
  token?: string;
}

export interface ProvidersResponse {
  google?: boolean;
  googleLoginUrl?: string;
}

export interface Login {
  email: string;
  password: string;
}

export interface Register {
  displayName: string;
  email: string;
  password: string;
}

export interface MeResponse {
  id: string;
  createdAt: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
  hasPassword: boolean;
  mfaMethod: MfaMethod | null;
  role: string;
}

export interface MessageResponse {
  message?: string;
}

export interface MfaChallengeResponse {
  message?: string;
  method: MfaMethod;
  mfaRequired?: boolean;
}

export interface MfaCode {
  code: string;
}

export interface Token {
  token: string;
}

export interface PasswordResetRequest {
  email: string;
}

export interface PasswordResetConfirm {
  newPassword: string;
  token: string;
}

export interface NewPassword {
  newPassword: string;
}

export interface UpdateMe {
  displayName: string;
}

export interface MfaStatusResponse {
  enabledAt: string | null;
  method: MfaMethod | null;
  recoveryCodesRemaining?: number;
}

export interface TotpSetupResponse {
  expiresAt: string;
  otpauthUri: string;
  qrCode: string;
  secret: string;
}

export interface RecoveryCodesResponse {
  recoveryCodes: string[];
}

export interface StepUpStatus {
  method: MfaMethod;
  verifiedUntil: string | null;
}

export interface PlatformInfoResponse {
  audioMessageMaxSeconds: number;
  audioMessageMinAmountFloor: string;
  donationMaxAmount: string;
  donationMinAmountFloor: string;
  feeMinAmount: string;
  feePercentage: string;
  messageMaxChars: number;
  payoutMinAmount: string;
}

export interface SocialLinkRequest {
  handle: string;
  network: SocialNetwork;
}

export interface SocialLinkResponse {
  handle: string;
  network: SocialNetwork;
  url: string;
}

export interface PublicRecipientResponse {
  bio: string | null;
  displayName: string;
  maxDonationAmount: string;
  minDonationAmount: string;
  slug: string;
  socialLinks: SocialLinkResponse[];
  verified: boolean;
}

export interface ActivateRecipient {
  acceptedTermsVersion: string;
  adult: boolean;
  document: string;
  personType: PersonType;
  slug: string;
}

export interface ActivationStatusResponse {
  alreadyRecipient: boolean;
  canActivate: boolean;
  emailVerified: boolean;
  mfaEnabled: boolean;
  termsVersion: string;
}

export interface RecipientResponse {
  id: string;
  bio: string | null;
  createdAt: string;
  documentMasked: string;
  minDonationAmount: string;
  pageUrl: string;
  personType: PersonType;
  slug: string;
  slugChangeAvailableAt: string | null;
  socialLinks: SocialLinkResponse[];
  status: RecipientStatus;
  termsAcceptedAt: string;
  termsVersion: string;
}

export interface UpdateRecipient {
  bio?: string | null;
  minDonationAmount?: string | null;
  socialLinks?: SocialLinkRequest[] | null;
}

export interface ChangeSlug {
  slug: string;
}

export interface SlugAvailabilityResponse {
  available: boolean;
  message: string | null;
  reason: "INVALID" | "RESERVED" | "TAKEN" | null;
  slug: string;
}

export interface Split {
  fee: string;
  gross: string;
  net: string;
}

export interface RecipientRules {
  fee: {
    donorPaysFeeExample: Split;
    examples: Split[];
    minAmount: string;
    percentage: string;
  };
  hold: {
    currentHours: number;
    medLookbackDays: number;
    newRecipientHours: number;
    trustAfterDays: number;
    trusted: boolean;
    trustedRecipientHours: number;
  };
  minimums: {
    audioMessageDefault: string;
    audioMessageFloor: string;
    donationFloor: string;
    donationMax: string;
    minDonationAmount: string;
  };
  payout: {
    feeAmount: string;
    freePerMonth: number;
    holderDocument: string;
    minAmount: string;
    verificationPending: boolean;
  };
  pixKeyChange: { cooldownHours: number };
  terms: { acceptedAt: string; acceptedVersion: string; currentVersion: string };
  voice: { fullLengthMinAmount: string; messageMaxChars: number; reducedMaxChars: number };
}

/** RFC 9457 Problem Details, plus the extra members the backend adds. */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  code?: string;
  method?: MfaMethod;
  currentVersion?: string;
  availableAt?: string;
  errors?: Record<string, string> | { field: string; message: string }[];
  [key: string]: unknown;
}
