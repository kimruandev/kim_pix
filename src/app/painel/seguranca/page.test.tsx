import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetResendCooldown } from "@/components/account/email-verification";
import { StepUpProvider } from "@/components/auth/step-up-provider";
import { problem, server } from "@/test/server";
import { renderWithClient } from "@/test/render";
import SecurityPage from "./page";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.push }),
  usePathname: () => "/painel/seguranca",
}));

const me = {
  id: "1",
  createdAt: "2026-12-01T00:00:00Z",
  displayName: "Ana",
  email: "ana@example.com",
  emailVerified: false,
  hasPassword: true,
  mfaMethod: null,
  role: "USER",
};

beforeEach(() => {
  nav.push.mockReset();
  resetResendCooldown();
  server.use(
    http.get("*/api/v1/me", () => HttpResponse.json(me)),
    http.get("*/api/v1/me/mfa", () => HttpResponse.json({ method: null, enabledAt: null, recoveryCodesRemaining: 0 })),
  );
});

function setup() {
  return renderWithClient(
    <StepUpProvider>
      <SecurityPage />
    </StepUpProvider>,
  );
}

const emailMethod = async () =>
  within((await screen.findByText("Código por e-mail")).closest("div.rounded-xl") as HTMLElement).getByRole("button", {
    name: "Usar este método",
  });

describe("Security page with an unconfirmed e-mail", () => {
  it("shows the pending step at the top", async () => {
    setup();
    expect(await screen.findByRole("heading", { name: "Confirme seu e-mail" })).toBeInTheDocument();
  });

  it("hides it once the e-mail is confirmed", async () => {
    server.use(http.get("*/api/v1/me", () => HttpResponse.json({ ...me, emailVerified: true })));
    setup();
    await screen.findByText("Código por e-mail");
    expect(screen.queryByRole("heading", { name: "Confirme seu e-mail" })).not.toBeInTheDocument();
  });

  it("'Usar este método' refused by the backend leads straight to the confirmation", async () => {
    server.use(http.post("*/api/v1/me/mfa/email", () => problem(409, "email-not-verified")));
    const { user } = setup();
    await screen.findByRole("heading", { name: "Confirme seu e-mail" });

    await user.click(await emailMethod());

    const alert = await screen.findByText(/Antes de ligar a verificação em duas etapas, confirme seu e-mail/);
    await user.click(within(alert.closest("[role=alert]") as HTMLElement).getByRole("button", { name: "Confirmar e-mail agora" }));
    expect(document.activeElement).toHaveAttribute("id", "confirmar-email");
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("refused inside the 'Confirme que é você' dialog: offers the shortcut there", async () => {
    server.use(
      http.post("*/api/v1/me/mfa/email", () => problem(403, "step-up-required", { method: "EMAIL_OTP" })),
      http.post("*/api/v1/me/step-up/email-code", () => problem(409, "email-not-verified")),
    );
    const { user } = setup();
    await screen.findByRole("heading", { name: "Confirme seu e-mail" });

    await user.click(await emailMethod());
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Enviar código por e-mail" }));

    expect(await within(dialog).findByText(/Antes de continuar, confirme seu e-mail/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Reenviar e-mail de confirmação" })).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Confirmar e-mail agora" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(document.activeElement).toHaveAttribute("id", "confirmar-email");
  });

  it("other errors keep the usual message", async () => {
    server.use(
      http.get("*/api/v1/me", () => HttpResponse.json({ ...me, emailVerified: true })),
      http.post("*/api/v1/me/mfa/email", () => problem(500, "internal")),
    );
    const { user } = setup();
    await user.click(await emailMethod());
    await screen.findByText("Código por e-mail");
    expect(screen.queryByText(/confirme seu e-mail/i)).not.toBeInTheDocument();
  });
});
