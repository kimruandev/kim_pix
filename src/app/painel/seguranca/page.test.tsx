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

  it("lets two-step verification be turned on: the emailed code also confirms the address", async () => {
    let codeSent = false;
    let confirmed = false;
    let enabled = false;
    const status = () => ({
      method: enabled ? "EMAIL_OTP" : null,
      enabledAt: enabled ? "2026-12-21T12:00:00Z" : null,
      recoveryCodesRemaining: 0,
      canDisable: enabled,
    });
    server.use(
      http.get("*/api/v1/me", () => HttpResponse.json({ ...me, emailVerified: confirmed })),
      http.get("*/api/v1/me/mfa", () => HttpResponse.json(status())),
      http.post("*/api/v1/me/mfa/email", () => {
        if (!confirmed) return problem(403, "step-up-required", { method: "EMAIL_OTP" });
        enabled = true;
        return HttpResponse.json(status());
      }),
      http.post("*/api/v1/me/step-up/email-code", () => {
        codeSent = true;
        return new HttpResponse(null, { status: 204 });
      }),
      http.post("*/api/v1/me/step-up", () => {
        confirmed = true;
        return HttpResponse.json({ method: "EMAIL_OTP", verifiedUntil: "2026-12-21T12:10:00Z" });
      }),
    );
    const { user } = setup();
    await screen.findByRole("heading", { name: "Confirme seu e-mail" });

    await user.click(await emailMethod());
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Enviar código por e-mail" }));
    await user.type(await within(dialog).findByRole("textbox"), "123456");
    await user.click(within(dialog).getByRole("button", { name: "Confirmar" }));

    expect(await screen.findByText("Ligada")).toBeInTheDocument();
    expect(codeSent).toBe(true);
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Confirme seu e-mail" })).not.toBeInTheDocument());
  });
});

describe("Display name", () => {
  it("shows the backend's message on the field", async () => {
    const message = "Este nome de exibição já está em uso.";
    server.use(
      http.patch("*/api/v1/me", () =>
        problem(409, "display-name-taken", { detail: "Os dados informados são inválidos.", fieldErrors: { displayName: message } }),
      ),
    );
    const { user } = setup();
    const input = await screen.findByRole("textbox", { name: "Nome de exibição" });
    await waitFor(() => expect(input).toHaveValue("Ana"));
    await user.type(input, " Live");
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText(message)).toBeInTheDocument();
  });
});
