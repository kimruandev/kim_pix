import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { confirmAge } from "@/lib/age-confirmation";
import { problem, server } from "@/test/server";
import { renderWithClient } from "@/test/render";
import DashboardHome from "./page";

const me = { id: "u1", displayName: "Ana", email: "ana@example.com", emailVerified: true, mfaMethod: null };

beforeEach(() => {
  server.use(
    http.get("*/api/v1/me", () => HttpResponse.json(me)),
    http.get("*/api/v1/recipients/me", () => problem(404, "not-a-recipient")),
    http.get("*/api/v1/recipients/activation", () =>
      HttpResponse.json({ alreadyRecipient: false, canActivate: false, emailVerified: true, mfaEnabled: false, termsVersion: "v1" }),
    ),
    http.get("*/api/v1/public/platform-info", () => HttpResponse.json({ feePercentage: "3.00", payoutMinAmount: "1.00" })),
  );
});

describe("Visão geral · Comece a receber doações", () => {
  it("lists age confirmation as a pending step that links to its section", async () => {
    renderWithClient(<DashboardHome />);
    const link = await screen.findByRole("link", { name: "Confirmar que tem 18 anos ou mais" });
    expect(link).toHaveAttribute("href", "/painel/seguranca#confirmar-idade");
  });

  it("marks it done once confirmed", async () => {
    confirmAge("u1");
    renderWithClient(<DashboardHome />);
    const label = await screen.findByText("Confirmar que tem 18 anos ou mais");
    expect(label).toHaveClass("line-through");
    expect(label.closest("a")).toBeNull();
  });

  it("keeps the other steps", async () => {
    renderWithClient(<DashboardHome />);
    expect(await screen.findByText("Confirmar e-mail")).toBeInTheDocument();
    expect(screen.getByText("Ligar a verificação em duas etapas")).toBeInTheDocument();
    expect(screen.getByText("Escolher endereço e aceitar os termos")).toBeInTheDocument();
  });
});
