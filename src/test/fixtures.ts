import type { AlertAppearance, CreatorReport, Donation, Goal, MeResponse, PlatformInfoResponse, PublicRecipientResponse, PublicVoice, ReceivedDonation, RecipientResponse } from "@/lib/api/types";

/** Test doubles in the shape of the contract. Typed, so a contract change breaks them at compile time. */
export const platform: PlatformInfoResponse = {
  anonymousDonorName: "Anônimo",
  audioMessageMaxSeconds: 45,
  audioMessageMinAmountFloor: "5.00",
  autopilotDelaySeconds: null,
  calculator: { min: "1.00", max: "300.00", step: "1.00", defaultAmount: "25.00" },
  donationPageBaseUrl: "https://kimpix.test/doar/",
  donationMaxAmount: "9999999999.99",
  donationMinAmountFloor: "1.00",
  donorNameMaxChars: 50,
  feeMinAmount: "0.10",
  feePercentage: "3.00",
  messageMaxChars: 500,
  payoutMinAmount: "1.00",
  suggestedAmounts: ["5.00", "10.00", "20.00"],
  testMode: false,
  voiceFullLengthMinAmount: "10.00",
  voiceReducedMaxChars: 20,
};

export const alertAppearance: AlertAppearance = { textSize: "MEDIUM", background: "NONE", backgroundColor: "#0C0E16", backgroundOpacity: 80, textColor: "#FFFFFF", highlightColor: null, showIcon: true };

export const publicRecipient: PublicRecipientResponse = {
  alertAppearance,
  avatarUrl: null,
  bio: "Lives de música toda sexta.",
  defaultAmount: "10.00",
  displayName: "Ana Live",
  maxDonationAmount: "9999999999.99",
  minDonationAmount: "2.00",
  slug: "ana-live",
  socialLinks: [{ network: "TWITCH", handle: "ana_live", url: "https://www.twitch.tv/ana_live" }],
  suggestedAmounts: ["10.00", "20.00", "50.00"],
  verified: true,
};

export const voice = (id: string, extra: Partial<PublicVoice> = {}): PublicVoice => ({
  id,
  name: id,
  category: "STANDARD",
  gender: "FEMALE",
  tier: "BASIC",
  minAmount: null,
  available: true,
  isDefault: false,
  sampleUrl: `/api/v1/public/voices/${id}/sample`,
  ...extra,
});

export const donation = (extra: Partial<Donation> = {}): Donation => ({
  token: "tok-1",
  status: "PENDING",
  amount: "10.00",
  total: "10.00",
  fee: "0.30",
  net: "9.70",
  donorName: "Marina",
  donorPaysFee: false,
  message: "*** demais",
  voiceId: null,
  youtube: null,
  hasRecordedAudio: false,
  createdAt: "2026-12-21T12:00:00Z",
  paidAt: null,
  accessExpiresAt: "2027-01-20T12:00:00Z",
  endToEndId: null,
  recipient: { displayName: "Ana Live", slug: "ana-live" },
  pix: { txid: "tx1", qrCode: "data:image/svg+xml;base64,AAAA", copyAndPaste: "000201PIXCODE", expiresAt: "2099-01-01T00:00:00Z" },
  ...extra,
});

export const account: MeResponse = {
  id: "u1",
  ageConfirmedAt: null,
  createdAt: "2026-12-01T00:00:00Z",
  displayName: "Ana",
  email: "ana@example.com",
  emailVerified: true,
  hasPassword: true,
  mfaMethod: "EMAIL_OTP",
  showInRankings: true,
  role: "USER",
};

export const creator: RecipientResponse = {
  avatarUrl: null,
  youtubeEnabled: false,
  youtubeMinAmount: "5.00",
  audioMessageEnabled: false,
  audioMessageMinAmount: "5.00",
  audioMessageNeedsApproval: true,
  id: "r1",
  bio: null,
  canChangeSlug: true,
  canReceive: true,
  createdAt: "2026-12-01T00:00:00Z",
  documentMasked: "***.982.247-**",
  minDonationAmount: "2.00",
  notifyOnDonation: true,
  pageUrl: "https://kimpix.test/doar/ana-live",
  personType: "PF",
  slug: "ana-live",
  slugChangeAvailableAt: null,
  socialLinks: [],
  status: "ACTIVE",
  termsAcceptedAt: "2026-12-01T00:00:00Z",
  termsVersion: "v1",
};

export const goal = (extra: Partial<Goal> = {}): Goal => ({
  id: "g1",
  title: "Microfone novo",
  targetAmount: "500.00",
  raisedAmount: "125.00",
  remainingAmount: "375.00",
  percentage: 25,
  reached: false,
  startsAt: "2026-12-20T12:00:30.123Z",
  endsAt: null,
  finishedAt: null,
  status: "ACTIVE",
  ...extra,
});

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as const;

/** Two days of December, with one donation on Sunday at 21h. */
export const report = (extra: Partial<CreatorReport> = {}): CreatorReport => ({
  from: "2026-12-26",
  to: "2026-12-27",
  groupBy: "DAY",
  totals: { donations: 1, raisedAmount: "20.00", averageAmount: "20.00", grossAmount: "20.62", feeAmount: "0.62", netAmount: "20.00" },
  timeline: [
    { from: "2026-12-26", to: "2026-12-26", donations: 0, raisedAmount: "0.00", grossAmount: "0.00", feeAmount: "0.00", netAmount: "0.00" },
    { from: "2026-12-27", to: "2026-12-27", donations: 1, raisedAmount: "20.00", grossAmount: "20.62", feeAmount: "0.62", netAmount: "20.00" },
  ],
  heatmap: DAYS.map((dayOfWeek) => ({
    dayOfWeek,
    hours: Array.from({ length: 24 }, (_, hour) => (dayOfWeek === "SUNDAY" && hour === 21 ? { hour, donations: 1, raisedAmount: "20.00" } : { hour, donations: 0, raisedAmount: "0.00" })),
  })),
  bestTime: { dayOfWeek: "SUNDAY", hour: 21, donations: 1, raisedAmount: "20.00" },
  amountBands: [
    { minAmount: "1.00", maxAmount: "19.99", donations: 0, raisedAmount: "0.00" },
    { minAmount: "20.00", maxAmount: null, donations: 1, raisedAmount: "20.00" },
  ],
  topDonors: [{ position: 1, displayName: "Bia", amount: "20.00" }],
  ...extra,
});

export const received = (extra: Partial<ReceivedDonation> = {}): ReceivedDonation => ({
  id: "d1",
  paidAt: "2026-12-28T01:30:00Z",
  status: "PAID",
  donorName: "Bia",
  message: "Boa live!",
  youtube: null,
  recordedAudio: false,
  amount: "10.00",
  donorPaysFee: false,
  refundedAmount: "0.00",
  raisedAmount: "10.00",
  grossAmount: "10.00",
  feeAmount: "0.30",
  netAmount: "9.70",
  ...extra,
});
