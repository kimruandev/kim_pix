import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { RecipientRules } from "@/lib/api/types";
import { renderWithClient } from "@/test/render";
import { server } from "@/test/server";
import RulesPage from "./page";

const rules = {
  fee: { percentage: "3.00", minAmount: "0.10", examples: [], donorPaysFeeExample: null },
  hold: { trusted: false, currentHours: 48, newRecipientHours: 48, trustAfterDays: 30, trustedRecipientHours: 24, medLookbackDays: 90 },
  payout: { verificationPending: false, minAmount: "1.00", freePerMonth: 2, feeAmount: "1.50", holderDocument: "***", verificationDeadlineDays: 7 },
  minimums: { minDonationAmount: "2.00", donationFloor: "1.00", donationMax: "9999999999.99" },
  voice: { fullLengthMinAmount: "7.00", intermediateMinAmount: "4.00", premiumMinAmount: "8.00", reducedMaxChars: 111, intermediateMaxChars: 222, messageMaxChars: 500 },
  pixKeyChange: { cooldownHours: 24 },
  terms: { acceptedVersion: "v1", acceptedAt: "2026-12-01T00:00:00Z", outdated: false, currentVersion: "v1" },
} as unknown as RecipientRules;

describe("RulesPage", () => {
  it("shows the voice tiers and no maximum donation", async () => {
    server.use(http.get("*/api/v1/recipients/me/rules", () => HttpResponse.json(rules)));
    renderWithClient(<RulesPage />);
    const below = await screen.findByText(/Caracteres lidos abaixo de R\$\s4,00/);
    expect(below.nextElementSibling).toHaveTextContent("111");
    expect(screen.getByText(/Caracteres lidos de R\$\s4,00 até menos de R\$\s7,00/).nextElementSibling).toHaveTextContent("222");
    expect(screen.queryByText(/máxima/)).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("9.999.999.999,99");
  });
});
