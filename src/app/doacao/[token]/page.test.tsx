import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Donation } from "@/lib/api/types";
import { donation, platform } from "@/test/fixtures";
import { problem, server } from "@/test/server";
import { renderWithClient } from "@/test/render";
import DonationPage from "./page";

vi.mock("next/navigation", () => ({ useParams: () => ({ token: "tok-1" }) }));

let current: Donation;
beforeEach(() => {
  current = donation();
  server.use(
    http.get("*/api/v1/public/platform-info", () => HttpResponse.json(platform)),
    http.get("*/api/v1/public/donations/tok-1", () => HttpResponse.json(current)),
  );
});

describe("DonationPage", () => {
  it("shows the QR code, the copy button and the time left", async () => {
    renderWithClient(<DonationPage />);
    expect(await screen.findByRole("img", { name: "QR Code do Pix" })).toHaveAttribute("src", "data:image/svg+xml;base64,AAAA");
    expect(screen.getByRole("button", { name: "Copiar código Pix" })).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("Vence em");
    expect(screen.getByText("*** demais")).toBeInTheDocument();
  });

  it("becomes a receipt by itself when the Pix is paid", async () => {
    renderWithClient(<DonationPage />);
    await screen.findByRole("timer");
    current = donation({ status: "PAID", pix: null, paidAt: "2026-12-21T12:01:00Z", endToEndId: "E123" });
    expect(await screen.findByRole("heading", { name: "Doação paga!" }, { timeout: 4500 })).toBeInTheDocument();
    expect(screen.getByText("E123")).toBeInTheDocument();
  }, 8000);

  it.each([
    ["EXPIRED", "O Pix venceu"],
    ["FAILED", "Valor diferente do cobrado"],
    ["REFUNDED", "Doação devolvida"],
  ] as const)("explains %s", async (status, title) => {
    current = donation({ status, pix: null });
    renderWithClient(<DonationPage />);
    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Doação paga!" })).not.toBeInTheDocument();
  });

  it("hides the simulator outside test mode", async () => {
    renderWithClient(<DonationPage />);
    await screen.findByRole("timer");
    expect(screen.queryByRole("button", { name: /Simular/ })).not.toBeInTheDocument();
  });

  it("simulates a payment with the wrong amount in test mode", async () => {
    let body: unknown;
    server.use(
      http.get("*/api/v1/public/platform-info", () => HttpResponse.json({ ...platform, testMode: true, autopilotDelaySeconds: 10 })),
      http.post("*/api/v1/dev/pix/charges/tx1/pay", async ({ request }) => {
        body = await request.json();
        current = donation({ status: "FAILED", pix: null });
        return HttpResponse.json({});
      }),
    );
    const { user } = renderWithClient(<DonationPage />);
    expect(await screen.findByText("Pagamento simulado em ~10 s")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Simular Pix com valor errado" }));
    expect(await screen.findByRole("heading", { name: "Valor diferente do cobrado" })).toBeInTheDocument();
    expect(body).toEqual({ amount: "11.00" });
  });

  it("says when the link is not valid", async () => {
    server.use(http.get("*/api/v1/public/donations/tok-1", () => problem(404, "donation-not-found")));
    renderWithClient(<DonationPage />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Doação não encontrada" })).toBeInTheDocument());
  });
});
