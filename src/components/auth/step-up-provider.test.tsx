import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { me as meApi } from "@/lib/api/endpoints";
import { isApiError } from "@/lib/api/client";
import { problem, server } from "@/test/server";
import { renderWithClient } from "@/test/render";
import { StepUpProvider } from "./step-up-provider";

/** A page that runs a sensitive operation (change password) and shows the outcome. */
function ChangePassword() {
  const [state, setState] = useState("idle");
  return (
    <>
      <button
        onClick={() =>
          meApi
            .changePassword({ newPassword: "outra-senha-longa" })
            .then(() => setState("saved"))
            .catch((e) => setState(isApiError(e) ? `failed: ${e.code}` : "failed"))
        }
      >
        Salvar senha
      </button>
      <p>state: {state}</p>
    </>
  );
}

function backend(method: "APP_TOTP" | "EMAIL_OTP") {
  const calls = { password: 0, verify: [] as string[], emailCode: 0 };
  let verified = false;
  server.use(
    http.put("*/api/v1/me/password", () => {
      calls.password++;
      return verified ? new HttpResponse(null, { status: 204 }) : problem(403, "step-up-required", { method });
    }),
    http.post("*/api/v1/me/step-up", async ({ request }) => {
      const { code } = (await request.json()) as { code: string };
      calls.verify.push(code);
      if (code !== "123456") return problem(400, "invalid-mfa-code", { detail: "Código inválido ou expirado." });
      verified = true;
      return HttpResponse.json({ method, verifiedUntil: "2026-12-13T21:00:00Z" });
    }),
    http.post("*/api/v1/me/step-up/email-code", () => {
      calls.emailCode++;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return calls;
}

function setup() {
  return renderWithClient(
    <StepUpProvider>
      <ChangePassword />
    </StepUpProvider>,
  );
}

describe("StepUpProvider", () => {
  it("asks for the app code and then completes the original operation", async () => {
    const calls = backend("APP_TOTP");
    const { user } = setup();

    await user.click(screen.getByRole("button", { name: "Salvar senha" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Confirme que é você");
    expect(dialog).toHaveTextContent("aplicativo autenticador");

    await user.type(within(dialog).getByRole("textbox"), "123456");
    await user.click(within(dialog).getByRole("button", { name: "Confirmar" }));

    expect(await screen.findByText("state: saved")).toBeInTheDocument();
    expect(calls).toMatchObject({ password: 2, verify: ["123456"] });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("keeps the dialog open on a wrong code", async () => {
    backend("APP_TOTP");
    const { user } = setup();

    await user.click(screen.getByRole("button", { name: "Salvar senha" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByRole("textbox"), "000000");
    await user.click(within(dialog).getByRole("button", { name: "Confirmar" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Código inválido ou expirado.");
    expect(screen.getByText("state: idle")).toBeInTheDocument();
  });

  it("sends an e-mail code first for EMAIL_OTP accounts", async () => {
    const calls = backend("EMAIL_OTP");
    const { user } = setup();

    await user.click(screen.getByRole("button", { name: "Salvar senha" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByRole("textbox")).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Enviar código por e-mail" }));
    await user.type(await within(dialog).findByRole("textbox"), "123456");
    await user.click(within(dialog).getByRole("button", { name: "Confirmar" }));

    expect(await screen.findByText("state: saved")).toBeInTheDocument();
    expect(calls.emailCode).toBe(1);
  });

  it("shows the backend's message when it is too soon for another e-mail code", async () => {
    backend("EMAIL_OTP");
    server.use(
      http.post("*/api/v1/me/step-up/email-code", () =>
        problem(429, "too-many-requests", { detail: "Aguarde um minuto antes de pedir outro código." }),
      ),
    );
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Salvar senha" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Enviar código por e-mail" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Aguarde um minuto antes de pedir outro código.");
  });

  it("fails the operation with step-up-required when the user closes the dialog", async () => {
    const calls = backend("APP_TOTP");
    const { user } = setup();

    await user.click(screen.getByRole("button", { name: "Salvar senha" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Fechar" }));

    expect(await screen.findByText("state: failed: step-up-required")).toBeInTheDocument();
    expect(calls.password).toBe(1);
  });
});
