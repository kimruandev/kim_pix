import type { Donation, MeResponse, PlatformInfoResponse, PublicRecipientResponse, PublicVoice, RecipientResponse } from "@/lib/api/types";

/** Test doubles in the shape of the contract. Typed, so a contract change breaks them at compile time. */
export const platform: PlatformInfoResponse = {
  anonymousDonorName: "Anônimo",
  audioMessageMaxSeconds: 45,
  audioMessageMinAmountFloor: "5.00",
  autopilotDelaySeconds: null,
  calculator: { min: "1.00", max: "300.00", step: "1.00", defaultAmount: "25.00" },
  donationPageBaseUrl: "https://kimpix.test/doar/",
  donationMaxAmount: "5000.00",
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

export const publicRecipient: PublicRecipientResponse = {
  bio: "Lives de música toda sexta.",
  defaultAmount: "10.00",
  displayName: "Ana Live",
  maxDonationAmount: "5000.00",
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
  role: "USER",
};

export const creator: RecipientResponse = {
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
