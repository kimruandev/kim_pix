import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TestToolsPage from "@/app/dev/ferramentas/page";
import DevLayout from "@/app/dev/layout";
import type { AdminVoice } from "@/lib/api/types";
import { account, platform } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";
import { StepUpProvider } from "@/components/auth/step-up-provider";
import AdminLayout from "./layout";
import AdminVoicesPage from "./vozes/page";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const robot: AdminVoice = {
  id: "v1",
  name: "Robô",
  active: false,
  category: "CHARACTER",
  gender: "NEUTRAL",
  language: "pt-BR",
  minAmount: "15.00",
  provider: "ELEVENLABS",
  providerReady: false,
  providerVoiceId: "abc",
  sortOrder: 10,
  tier: "PREMIUM",
};

beforeEach(() => {
  document.cookie = "XSRF-TOKEN=t";
  router.replace.mockReset();
});

describe("AdminLayout", () => {
  it("sends anyone who is not an admin back to the dashboard", async () => {
    server.use(http.get("*/api/v1/me", () => HttpResponse.json(account)));
    renderWithClient(<AdminLayout>segredo</AdminLayout>);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/painel"));
    expect(screen.queryByText("segredo")).not.toBeInTheDocument();
  });
});

describe("AdminVoicesPage", () => {
  it("warns about a provider without configuration and activates a voice", async () => {
    let body: unknown;
    server.use(
      http.get("*/api/v1/admin/voices", () => HttpResponse.json([robot])),
      http.patch("*/api/v1/admin/voices/v1", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...robot, active: true });
      }),
    );
    const { user } = renderWithClient(<AdminVoicesPage />);
    expect(await screen.findByText(/ElevenLabs não está configurado/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ativar" }));
    await waitFor(() => expect(body).toEqual({ active: true }));
  });

  it("shows when the voice already exists", async () => {
    server.use(
      http.get("*/api/v1/admin/voices", () => HttpResponse.json([])),
      http.post("*/api/v1/admin/voices", () => problem(409, "voice-already-exists", { detail: "Esta voz já está no catálogo." })),
    );
    const { user } = renderWithClient(<AdminVoicesPage />);
    await user.click(screen.getByRole("button", { name: "Nova voz" }));
    await user.type(screen.getByLabelText("Nome"), "Robô");
    await user.type(screen.getByLabelText("Código no provedor"), "abc");
    await user.click(screen.getByRole("button", { name: "Criar voz" }));
    expect(await screen.findByText("Esta voz já está no catálogo.")).toBeInTheDocument();
  });
});

describe("admin confirmation", () => {
  it("asks for the code over the form, keeps the form on Escape and repeats the request after it", async () => {
    let confirmed = false;
    let created = 0;
    server.use(
      http.get("*/api/v1/admin/voices", () => HttpResponse.json([])),
      http.post("*/api/v1/admin/voices", () => {
        if (!confirmed) return problem(403, "step-up-required", { method: "APP_TOTP", detail: "Confirme que é você." });
        created++;
        return HttpResponse.json(robot, { status: 201 });
      }),
      http.post("*/api/v1/me/step-up", () => {
        confirmed = true;
        return HttpResponse.json({ method: "APP_TOTP" });
      }),
    );
    const { user } = renderWithClient(
      <StepUpProvider>
        <AdminVoicesPage />
      </StepUpProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Nova voz" }));
    await user.type(screen.getByLabelText("Nome"), "Robô");
    await user.type(screen.getByLabelText("Código no provedor"), "abc");
    await user.click(screen.getByRole("button", { name: "Criar voz" }));
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(2));

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(1));
    expect(screen.getByLabelText("Nome")).toHaveValue("Robô");

    await user.click(screen.getByRole("button", { name: "Criar voz" }));
    await waitFor(() => expect(screen.getAllByRole("dialog")).toHaveLength(2));
    await user.click(screen.getAllByRole("textbox").at(-1)!);
    await user.paste("123456");
    await user.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(created).toBe(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("test tools", () => {
  it("do not exist outside test mode", async () => {
    server.use(http.get("*/api/v1/public/platform-info", () => HttpResponse.json(platform)));
    renderWithClient(
      <DevLayout>
        <TestToolsPage />
      </DevLayout>,
    );
    expect(await screen.findByText("Página não encontrada")).toBeInTheDocument();
    expect(screen.queryByText("Ferramentas de teste")).not.toBeInTheDocument();
  });

  it("masks the owner's document while typing and refuses extra characters", async () => {
    const { user } = renderWithClient(<TestToolsPage />);
    const owner = screen.getByLabelText("CPF ou CNPJ do dono");
    await user.type(owner, "52998224725");
    expect(owner).toHaveValue("529.982.247-25");
    await user.clear(owner);
    await user.type(owner, "11222333000181999");
    expect(owner).toHaveValue("11.222.333/0001-81");
    await user.type(owner, "{Backspace}{Backspace}{Backspace}");
    expect(owner).toHaveValue("112.223.330-00"); // 11 digits left: a CPF again
  });

  it("masks the key for the selected type and clears it when the type changes", async () => {
    let body: unknown;
    server.use(
      http.post("*/api/v1/dev/pix/keys", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ type: "PHONE", key: "+5511999998888" });
      }),
    );
    const { user } = renderWithClient(<TestToolsPage />);
    const key = screen.getByLabelText("Chave");
    await user.type(key, "ana@exemplo.com");
    await user.selectOptions(screen.getByLabelText("Tipo"), "PHONE");
    expect(key).toHaveValue("");

    await user.type(key, "119999988889");
    expect(key).toHaveValue("(11) 99999-8888");
    await user.type(screen.getByLabelText("CPF ou CNPJ do dono"), "52998224725");
    await user.click(screen.getByRole("button", { name: "Cadastrar chave" }));
    expect(await screen.findByRole("status")).toHaveTextContent("+5511999998888");
    expect(body).toEqual({ type: "PHONE", key: "(11) 99999-8888", ownerDocument: "529.982.247-25" });
  });

  it("simulates a MED of part of the amount", async () => {
    let body: unknown;
    server.use(
      http.post("*/api/v1/dev/pix/charges/tx1/med", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ amount: "5.50", endToEndId: "E1", notified: true, refundId: "D1" });
      }),
    );
    const { user } = renderWithClient(<TestToolsPage />);
    await user.type(screen.getByLabelText("txid da cobrança"), "tx1");
    await user.type(screen.getByLabelText("Valor (opcional)"), "550");
    await user.click(screen.getByRole("button", { name: "Simular MED" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/5,50/);
    expect(body).toEqual({ amount: "5.50" });
  });
});
