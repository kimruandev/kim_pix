import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PayoutsResponse, PayoutView, PixKeyResponse } from "@/lib/api/types";
import { creator, platform } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";
import PayoutsPage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const payouts = (extra: Partial<PayoutsResponse> = {}): PayoutsResponse => ({
  available: "120.50",
  blockers: [],
  canWithdraw: true,
  feeAmount: "0.50",
  freePerMonth: 3,
  freeRemainingThisMonth: 0,
  maxAmount: "120.00",
  minAmount: "1.00",
  nextFee: "0.50",
  payouts: [],
  payoutsBlockedUntil: null,
  pixKey: { type: "CPF", maskedKey: "***.982.247-**" },
  verificationDeadline: null,
  verificationReminder: null,
  ...extra,
});
const payout = (extra: Partial<PayoutView> = {}): PayoutView => ({
  id: "p1",
  amount: "120.00",
  fee: "0.50",
  total: "120.50",
  status: "PROCESSING",
  failureReason: null,
  finished: false,
  endToEndId: null,
  requestedAt: "2026-12-21T12:00:00Z",
  completedAt: null,
  pixKey: { type: "CPF", maskedKey: "***.982.247-**" },
  ...extra,
});
const pixKey: PixKeyResponse = {
  changeCooldownHours: 72,
  defaultType: "CPF",
  lastKeyBlocked: false,
  current: { id: "k1", type: "CPF", maskedKey: "***.982.247-**", status: "ACTIVE", createdAt: "2026-12-01T00:00:00Z", replacedAt: null },
  history: [],
  holderDocument: "***.982.247-**",
  payoutsBlockedUntil: null,
  personType: "PF",
};

let list: PayoutsResponse;
beforeEach(() => {
  document.cookie = "XSRF-TOKEN=t";
  list = payouts();
  server.use(
    http.get("*/api/v1/public/platform-info", () => HttpResponse.json(platform)),
    http.get("*/api/v1/recipients/me", () => HttpResponse.json(creator)),
    http.get("*/api/v1/recipients/me/payouts", () => HttpResponse.json(list)),
    http.get("*/api/v1/recipients/me/pix-key", () => HttpResponse.json(pixKey)),
  );
});

describe("PayoutsPage", () => {
  it("masks the amount and still refuses more than the balance", async () => {
    const { user } = renderWithClient(<PayoutsPage />);
    const field = await screen.findByLabelText("Valor");
    await user.type(field, "1a2345");
    expect(field).toHaveValue("123,45"); // over the 120.00 available: refused, never cut to a smaller amount
    expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Sacar tudo" }));
    expect(field).toHaveValue("120,00");
    expect(screen.getByRole("button", { name: "Continuar" })).toBeEnabled();
  });

  it("lists what is missing, with shortcuts", async () => {
    list = payouts({ canWithdraw: false, blockers: ["RECIPIENT_NOT_VERIFIED", "PIX_KEY_MISSING"], pixKey: null });
    renderWithClient(<PayoutsPage />);
    expect(await screen.findByText("Verificar sua identidade.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Verificar" })).toHaveAttribute("href", "/painel/verificacao");
    expect(screen.getByText("Cadastrar uma chave Pix.")).toBeInTheDocument();
    expect(screen.queryByText("Pedir um saque")).not.toBeInTheDocument();
  });

  it("repeats the same Idempotency-Key after a failure without an answer, and follows the payout", async () => {
    const sent: { key: string | null; body: unknown }[] = [];
    server.use(
      http.post("*/api/v1/recipients/me/payouts", async ({ request }) => {
        sent.push({ key: request.headers.get("Idempotency-Key"), body: await request.json() });
        return sent.length === 1 ? HttpResponse.error() : HttpResponse.json(payout(), { status: 202 });
      }),
      http.get("*/api/v1/recipients/me/payouts/p1", () => HttpResponse.json(payout({ status: "FAILED", finished: true, failureReason: "bank-rejected" }))),
    );
    const { user } = renderWithClient(<PayoutsPage />);
    await user.click(await screen.findByRole("button", { name: "Sacar tudo" }));
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/Taxa.*0,50/);
    expect(dialog).toHaveTextContent("***.982.247-**");

    await user.click(screen.getByRole("button", { name: /^Sacar R\$/ }));
    await screen.findByRole("alert");
    await user.click(screen.getByRole("button", { name: /^Sacar R\$/ }));
    expect(await screen.findByText(/O banco recusou o Pix/)).toBeInTheDocument();
    expect(sent).toHaveLength(2);
    expect(sent[0].body).toEqual({ amount: "120.00" });
    expect(sent[0].key).toMatch(/^[0-9a-f-]{36}$/);
    expect(sent[1].key).toBe(sent[0].key);
  });

  it("uses a new key after a definitive refusal and shows the new maximum", async () => {
    const keys: (string | null)[] = [];
    server.use(
      http.post("*/api/v1/recipients/me/payouts", ({ request }) => {
        keys.push(request.headers.get("Idempotency-Key"));
        return problem(409, "insufficient-balance", { detail: "Saldo insuficiente.", maxAmount: "80.00" });
      }),
    );
    const { user } = renderWithClient(<PayoutsPage />);
    await user.click(await screen.findByRole("button", { name: "Sacar tudo" }));
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    await user.click(screen.getByRole("button", { name: /^Sacar R\$/ }));
    expect(await screen.findByText(/Agora você pode sacar até R\$\s80,00/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Sacar R\$/ }));
    await waitFor(() => expect(keys).toHaveLength(2));
    expect(keys[1]).not.toBe(keys[0]);
  });

  it("warns about the waiting time before changing the Pix key", async () => {
    const { user } = renderWithClient(<PayoutsPage />);
    await user.click(await screen.findByRole("button", { name: "Trocar chave" }));
    expect(screen.getByText(/bloqueados por 72 horas/)).toBeInTheDocument();
  });

  it("asks for another key when the bank blocked the current one", async () => {
    server.use(
      http.get("*/api/v1/recipients/me/pix-key", () =>
        HttpResponse.json({ ...pixKey, current: null, lastKeyBlocked: true, history: [{ ...pixKey.current, status: "BLOCKED" }] }),
      ),
    );
    renderWithClient(<PayoutsPage />);
    expect(await screen.findByText(/o banco informou outro titular/)).toBeInTheDocument();
  });
});
