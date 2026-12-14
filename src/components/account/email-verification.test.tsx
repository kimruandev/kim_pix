import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { qk } from "@/lib/api/queries";
import { problem, server } from "@/test/server";
import { renderWithClient } from "@/test/render";
import {
  EmailConfirmationCard,
  EmailNotVerifiedAlert,
  isEmailNotVerifiedError,
  resetResendCooldown,
  ResendConfirmationButton,
} from "./email-verification";

const nav = vi.hoisted(() => ({ push: vi.fn(), pathname: "/painel" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.push }),
  usePathname: () => nav.pathname,
}));

const apiError = (status: number, code: string) => new ApiError(status, { type: `https://kimpix.com.br/problems/${code}`, status });

const unverified = { id: "1", displayName: "Ana", email: "ana@example.com", emailVerified: false, mfaMethod: null };

beforeEach(() => {
  nav.push.mockReset();
  nav.pathname = "/painel";
});
afterEach(() => {
  resetResendCooldown();
  vi.useRealTimers();
});

describe("isEmailNotVerifiedError", () => {
  it("recognises the contract's code", () => {
    expect(isEmailNotVerifiedError(apiError(409, "email-not-verified"))).toBe(true);
  });

  it("treats any 409 as 'confirm your e-mail' for an unconfirmed account", () => {
    expect(isEmailNotVerifiedError(apiError(409, "other-code"), unverified as never)).toBe(true);
  });

  it("ignores other errors", () => {
    expect(isEmailNotVerifiedError(apiError(409, "other-code"), { ...unverified, emailVerified: true } as never)).toBe(false);
    expect(isEmailNotVerifiedError(apiError(400, "invalid-code"), unverified as never)).toBe(false);
    expect(isEmailNotVerifiedError(new Error("boom"))).toBe(false);
  });
});

describe("ResendConfirmationButton", () => {
  it("asks the API for a new link and then waits a minute", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let calls = 0;
    server.use(
      http.post("*/api/v1/auth/email-verification/resend", () => {
        calls++;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = renderWithClient(<ResendConfirmationButton />);

    await user.click(screen.getByRole("button", { name: "Reenviar e-mail de confirmação" }));
    const waiting = await screen.findByRole("button", { name: /Reenviar em 60s/ });
    expect(waiting).toBeDisabled();
    expect(calls).toBe(1);

    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(screen.getByRole("button", { name: "Reenviar e-mail de confirmação" })).toBeEnabled();
  });

  it("starts the wait when the backend says it is too soon (429)", async () => {
    server.use(http.post("*/api/v1/auth/email-verification/resend", () => problem(429, "too-many-requests")));
    const { user } = renderWithClient(<ResendConfirmationButton />);
    await user.click(screen.getByRole("button", { name: "Reenviar e-mail de confirmação" }));
    expect(await screen.findByRole("button", { name: /Reenviar em \d+s/ })).toBeDisabled();
  });

  it("shares the wait between every resend button on the page", async () => {
    server.use(http.post("*/api/v1/auth/email-verification/resend", () => new HttpResponse(null, { status: 204 })));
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

describe("EmailNotVerifiedAlert", () => {
  it("takes the user to the confirmation card from another page", async () => {
    const onNavigate = vi.fn();
    const { user } = renderWithClient(<EmailNotVerifiedAlert action="continuar" onNavigate={onNavigate} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Antes de continuar, confirme seu e-mail");
    await user.click(screen.getByRole("button", { name: "Confirmar e-mail agora" }));
    expect(onNavigate).toHaveBeenCalledOnce();
    expect(nav.push).toHaveBeenCalledWith("/painel/seguranca#confirmar-email");
  });

  it("scrolls to the card when it is already on the page", async () => {
    nav.pathname = "/painel/seguranca";
    const { user } = renderWithClient(
      <>
        <EmailConfirmationCard email="ana@example.com" />
        <EmailNotVerifiedAlert action="continuar" />
      </>,
    );
    const card = document.getElementById("confirmar-email")!;
    await user.click(screen.getByRole("button", { name: "Confirmar e-mail agora" }));
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(card);
    expect(nav.push).not.toHaveBeenCalled();
  });
});
