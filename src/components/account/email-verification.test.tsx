import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { qk } from "@/lib/api/queries";
import { problem, server } from "@/test/server";
import { renderWithClient } from "@/test/render";
import {
  EmailConfirmationCard,
  resetResendCooldown,
  ResendConfirmationButton,
} from "./email-verification";

const unverified = { id: "1", displayName: "Ana", email: "ana@example.com", emailVerified: false, mfaMethod: null };

afterEach(() => {
  resetResendCooldown();
  vi.useRealTimers();
});

describe("ResendConfirmationButton", () => {
  it("asks the API for a new link and then waits as long as it says", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let calls = 0;
    server.use(
      http.post("*/api/v1/auth/email-verification/resend", () => {
        calls++;
        return new HttpResponse(null, { status: 204, headers: { "Retry-After": "45" } });
      }),
    );
    const { user } = renderWithClient(<ResendConfirmationButton />);

    await user.click(screen.getByRole("button", { name: "Reenviar e-mail de confirmação" }));
    const waiting = await screen.findByRole("button", { name: /Reenviar em 45s/ });
    expect(waiting).toBeDisabled();
    expect(calls).toBe(1);

    await act(() => vi.advanceTimersByTimeAsync(45_000));
    expect(screen.getByRole("button", { name: "Reenviar e-mail de confirmação" })).toBeEnabled();
  });

  it("starts the wait when the backend says it is too soon (429)", async () => {
    server.use(http.post("*/api/v1/auth/email-verification/resend", () => problem(429, "too-many-requests", { retryAfterSeconds: 30 })));
    const { user } = renderWithClient(<ResendConfirmationButton />);
    await user.click(screen.getByRole("button", { name: "Reenviar e-mail de confirmação" }));
    expect(await screen.findByRole("button", { name: /Reenviar em (30|29)s/ })).toBeDisabled();
  });

  it("shares the wait between every resend button on the page", async () => {
    server.use(http.post("*/api/v1/auth/email-verification/resend", () => new HttpResponse(null, { status: 204, headers: { "Retry-After": "45" } })));
    const { user } = renderWithClient(
      <>
        <ResendConfirmationButton />
        <ResendConfirmationButton />
      </>,
    );
    await user.click(screen.getAllByRole("button", { name: "Reenviar e-mail de confirmação" })[0]);
    await waitFor(() => expect(screen.getAllByRole("button", { name: /Reenviar em/ })).toHaveLength(2));
  });
});

describe("EmailConfirmationCard", () => {
  it("explains the pending step and offers both actions", () => {
    renderWithClient(<EmailConfirmationCard email="ana@example.com" />);
    const card = screen.getByRole("heading", { name: "Confirme seu e-mail" }).closest("#confirmar-email")!;
    expect(card).toHaveTextContent("ana@example.com");
    expect(within(card as HTMLElement).getByRole("button", { name: "Reenviar e-mail de confirmação" })).toBeInTheDocument();
    expect(within(card as HTMLElement).getByRole("button", { name: /Já confirmei/ })).toBeInTheDocument();
  });

  it("'Já confirmei' refreshes the account", async () => {
    server.use(http.get("*/api/v1/me", () => HttpResponse.json({ ...unverified, emailVerified: true })));
    const { user, client } = renderWithClient(<EmailConfirmationCard email="ana@example.com" />);
    client.setQueryData(qk.me, unverified);
    await user.click(screen.getByRole("button", { name: /Já confirmei/ }));
    await waitFor(() => expect(client.getQueryData(qk.me)).toMatchObject({ emailVerified: true }));
  });

  it("gets focus when the page is opened with #confirmar-email", () => {
    window.location.hash = "#confirmar-email";
    renderWithClient(<EmailConfirmationCard email="ana@example.com" />);
    expect(document.activeElement).toHaveAttribute("id", "confirmar-email");
    window.location.hash = "";
  });
});
