import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SimulatedKycPage from "@/app/dev/kyc/page";
import type { VerificationAttempt, VerificationResponse } from "@/lib/api/types";
import { creator, platform } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";
import VerificationPage from "./page";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, useSearchParams: () => new URLSearchParams("reference=ref-1") }));

const attempt = (extra: Partial<VerificationAttempt> = {}): VerificationAttempt => ({
  id: "v1",
  status: "PENDING",
  createdAt: "2026-12-21T12:00:00Z",
  expiresAt: "2026-12-21T13:00:00Z",
  completedAt: null,
  failureReason: null,
  verificationUrl: "https://kimpix.example/dev/kyc?reference=ref-1",
  ...extra,
});
const state = (extra: Partial<VerificationResponse> = {}): VerificationResponse => ({
  attemptsLast24h: 0,
  canStart: true,
  latest: null,
  maxAttemptsPerDay: 3,
  attemptWindowHours: 12,
  nextAttemptAt: null,
  recipientStatus: "ACTIVE",
  ...extra,
});

let current: VerificationResponse;
beforeEach(() => {
  document.cookie = "XSRF-TOKEN=t";
  router.push.mockReset();
  router.replace.mockReset();
  current = state();
  server.use(
    http.get("*/api/v1/public/platform-info", () => HttpResponse.json({ ...platform, testMode: true, autopilotDelaySeconds: 10 })),
    http.get("*/api/v1/recipients/me", () => HttpResponse.json(creator)),
    http.get("*/api/v1/recipients/me/verification", () => HttpResponse.json(current)),
  );
});

describe("VerificationPage", () => {
  it("shows the attempt window the backend sends", async () => {
    renderWithClient(<VerificationPage />);
    expect(await screen.findByText("Até 3 tentativas a cada 12 horas.")).toBeInTheDocument();
  });

  it("starts and opens the simulated provider page", async () => {
    server.use(http.post("*/api/v1/recipients/me/verification", () => HttpResponse.json(state({ canStart: false, latest: attempt() }))));
    const { user } = renderWithClient(<VerificationPage />);
    await user.click(await screen.findByRole("button", { name: "Verificar identidade" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/dev/kyc?reference=ref-1"));
  });

  it("lets a pending verification continue", async () => {
    current = state({ canStart: false, latest: attempt() });
    renderWithClient(<VerificationPage />);
    expect(await screen.findByRole("button", { name: "Continuar verificação" })).toBeInTheDocument();
  });

  it.each([
    ["liveness-failed", /confirmar que era você/],
    ["something-new", /A verificação não foi concluída/],
  ])("explains a retry (%s)", async (failureReason, text) => {
    current = state({ latest: attempt({ status: "RETRY", failureReason, verificationUrl: null }) });
    renderWithClient(<VerificationPage />);
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
  });

  it("offers no new attempt when rejected or out of attempts", async () => {
    current = state({ canStart: false, recipientStatus: "REJECTED", latest: attempt({ status: "REJECTED", failureReason: "document-irregular" }) });
    const { unmount } = renderWithClient(<VerificationPage />);
    expect(await screen.findByText(/Fale com o suporte/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    unmount();
    current = state({ canStart: false, nextAttemptAt: "2026-12-22T12:00:00Z" });
    renderWithClient(<VerificationPage />);
    expect(await screen.findByText(/Tente de novo a partir de/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("SimulatedKycPage", () => {
  beforeEach(() => {
    current = state({ canStart: false, latest: attempt() });
  });

  it("goes back by itself when the autopilot approves", async () => {
    renderWithClient(<SimulatedKycPage />);
    expect(await screen.findByText(/aprovação automática em ~10 s/)).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
    current = state({ canStart: false, recipientStatus: "VERIFIED", latest: attempt({ status: "APPROVED" }) });
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/painel/verificacao"), { timeout: 3000 });
  });

  it("sends the chosen result", async () => {
    let body: unknown;
    server.use(
      http.post("*/api/v1/dev/kyc/verifications/ref-1/complete", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({});
      }),
    );
    const { user } = renderWithClient(<SimulatedKycPage />);
    await user.click(await screen.findByRole("button", { name: "Pedir nova tentativa" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/painel/verificacao"));
    expect(body).toEqual({ result: "RETRY" });
  });

  it("shows why a finished verification can't be changed", async () => {
    server.use(http.post("*/api/v1/dev/kyc/verifications/ref-1/complete", () => problem(409, "verification-already-completed", { detail: "Já concluída." })));
    const { user } = renderWithClient(<SimulatedKycPage />);
    await user.click(await screen.findByRole("button", { name: "Aprovar" }));
    expect(await screen.findByText("Já concluída.")).toBeInTheDocument();
  });
});
