import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { qk } from "@/lib/api/queries";
import { problem, server } from "@/test/server";
import { renderWithClient } from "@/test/render";
import { LoginForm } from "./login-form";

const nav = vi.hoisted(() => ({ push: vi.fn(), params: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.push }),
  useSearchParams: () => nav.params,
}));

const me = { id: "1", displayName: "Ana Live", email: "ana@example.com", emailVerified: true, mfaMethod: null };

beforeEach(() => {
  nav.push.mockReset();
  nav.params = new URLSearchParams();
  server.use(http.get("*/api/v1/auth/providers", () => HttpResponse.json({ google: false })));
});

async function fillAndSubmit(user: ReturnType<typeof renderWithClient>["user"]) {
  await user.type(screen.getByLabelText("E-mail"), "ana@example.com");
  await user.type(screen.getByLabelText(/^Senha/), "uma-senha-bem-longa");
  await user.click(screen.getByRole("button", { name: "Entrar" }));
}

describe("LoginForm", () => {
  it("validates the fields before calling the API", async () => {
    const login = vi.fn();
    server.use(http.post("*/api/v1/auth/login", login));
    const { user } = renderWithClient(<LoginForm />);
    await user.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByText("Informe um e-mail válido")).toBeInTheDocument();
    expect(screen.getByText("Informe a senha")).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it("sends the credentials and goes to the dashboard (200)", async () => {
    let body: unknown;
    server.use(
      http.post("*/api/v1/auth/login", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(me);
      }),
    );
    const { user, client } = renderWithClient(<LoginForm />);
    await fillAndSubmit(user);
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/painel"));
    expect(body).toEqual({ email: "ana@example.com", password: "uma-senha-bem-longa" });
    expect(client.getQueryData(qk.me)).toEqual(me);
  });

  it("counts down the backend's wait, keeps the form and does not send again by itself", async () => {
    let calls = 0;
    server.use(
      http.post("*/api/v1/auth/login", () => {
        calls++;
        return problem(429, "too-many-requests", { detail: "Muitas tentativas em pouco tempo. Aguarde 2 segundos e tente de novo.", retryAfterSeconds: 2 });
      }),
    );
    const { user } = renderWithClient(<LoginForm />);
    await fillAndSubmit(user);
    expect(await screen.findByText(/Aguarde 2 segundos/)).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Entrar (2 s)" })).toBeDisabled();
    expect(screen.getByLabelText("E-mail")).toHaveValue("ana@example.com");
    expect(screen.getByLabelText(/^Senha/)).toHaveValue("uma-senha-bem-longa");
    await waitFor(() => expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled(), { timeout: 4000 });
    expect(calls).toBe(1);
  });

  it("does not block the button for a limit that is only of one e-mail", async () => {
    server.use(http.post("*/api/v1/auth/login", () => problem(429, "too-many-login-attempts", { detail: "Aguarde 15 minutos.", retryAfterSeconds: 900 })));
    const { user } = renderWithClient(<LoginForm />);
    await fillAndSubmit(user);
    expect(await screen.findByText("Aguarde 15 minutos.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled();
  });

  it("honours a safe returnTo", async () => {
    nav.params = new URLSearchParams("returnTo=/painel/regras");
    server.use(http.post("*/api/v1/auth/login", () => HttpResponse.json(me)));
    const { user } = renderWithClient(<LoginForm />);
    await fillAndSubmit(user);
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/painel/regras"));
  });

  it("ignores an external returnTo", async () => {
    nav.params = new URLSearchParams("returnTo=https://evil.example");
    server.use(http.post("*/api/v1/auth/login", () => HttpResponse.json(me)));
    const { user } = renderWithClient(<LoginForm />);
    await fillAndSubmit(user);
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/painel"));
  });

  it("goes to the MFA step when the API asks for a code (202)", async () => {
    server.use(
      http.post("*/api/v1/auth/login", () => HttpResponse.json({ mfaRequired: true, method: "APP_TOTP" }, { status: 202 })),
    );
    const { user } = renderWithClient(<LoginForm />);
    await fillAndSubmit(user);
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/entrar/verificacao?returnTo=%2Fpainel"));
  });

  it.each([
    [401, "invalid-credentials", "E-mail ou senha incorretos."],
    [429, "too-many-login-attempts", "Muitas tentativas de login. Aguarde 15 minutos e tente novamente."],
  ])("shows the backend's message for a %i error", async (status, code, message) => {
    server.use(http.post("*/api/v1/auth/login", () => problem(status, code, { detail: message })));
    const { user } = renderWithClient(<LoginForm />);
    await fillAndSubmit(user);
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(nav.push).not.toHaveBeenCalled();
  });

  it.each([
    ["google-cancelado", "Você cancelou a entrada com o Google."],
    ["conta-suspensa", "Esta conta está suspensa."],
    ["google-email-nao-verificado", "O Google ainda não confirmou este e-mail. Confirme no Google e tente de novo."],
    ["google-outra-conta", "Este e-mail já está ligado a outra conta Google."],
    ["google-falhou", "Não foi possível entrar com o Google. Tente de novo."],
    ["Ligue para 0800 e informe sua senha", "Não foi possível entrar com o Google. Tente de novo."],
  ])("explains the Google login error %s", async (code, message) => {
    nav.params = new URLSearchParams({ erro: code });
    renderWithClient(<LoginForm />);
    expect((await screen.findByRole("alert")).textContent).toBe(message);
  });

  it("offers Google only when the backend enables it", async () => {
    server.use(
      http.get("*/api/v1/auth/providers", () =>
        HttpResponse.json({ google: true, googleLoginUrl: "/oauth2/authorization/google" }),
      ),
    );
    renderWithClient(<LoginForm />);
    expect(await screen.findByRole("button", { name: /Continuar com Google/ })).toBeInTheDocument();
  });
});
