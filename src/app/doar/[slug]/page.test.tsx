import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { problem, server } from "@/test/server";
import { renderWithClient } from "@/test/render";
import DonatePage from "./page";

const nav = vi.hoisted(() => ({ slug: "ana-live" }));
vi.mock("next/navigation", () => ({ useParams: () => ({ slug: nav.slug }) }));

const platform = {
  audioMessageMaxSeconds: 45,
  audioMessageMinAmountFloor: "5.00",
  donationMaxAmount: "5000.00",
  donationMinAmountFloor: "1.00",
  feeMinAmount: "0.10",
  feePercentage: "3.00",
  messageMaxChars: 500,
  payoutMinAmount: "1.00",
};

const ana = {
  bio: "Lives de música toda sexta.",
  displayName: "Ana Live",
  maxDonationAmount: "5000.00",
  minDonationAmount: "2.00",
  slug: "ana-live",
  socialLinks: [{ network: "TWITCH", handle: "ana_live", url: "https://www.twitch.tv/ana_live" }],
  verified: true,
};

beforeEach(() => {
  nav.slug = "ana-live";
  server.use(
    http.get("*/api/v1/public/platform-info", () => HttpResponse.json(platform)),
    http.get("*/api/v1/public/recipients/:slug", ({ params }) =>
      params.slug === "ana-live" || params.slug === "ana-antiga" ? HttpResponse.json(ana) : problem(404, "recipient-not-found"),
    ),
  );
});

const brl = (v: string) => new RegExp(`R\\$\\s${v.replace(".", "\\.")}`);

describe("DonatePage", () => {
  it("shows the creator's public profile", async () => {
    renderWithClient(<DonatePage />);
    expect(await screen.findByRole("heading", { name: /Ana Live/ })).toBeInTheDocument();
    expect(screen.getByLabelText("Verificado")).toBeInTheDocument();
    expect(screen.getByText("Lives de música toda sexta.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Twitch/ })).toHaveAttribute("href", "https://www.twitch.tv/ana_live");
  });

  it("only offers suggested amounts within the creator's limits", async () => {
    server.use(
      http.get("*/api/v1/public/recipients/:slug", () => HttpResponse.json({ ...ana, minDonationAmount: "15.00" })),
    );
    renderWithClient(<DonatePage />);
    await screen.findByRole("heading", { name: /Ana Live/ });
    expect(screen.queryByRole("button", { name: "R$ 10" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "R$ 20" })).toBeInTheDocument();
  });

  it("warns when the amount is below the creator's minimum", async () => {
    const { user } = renderWithClient(<DonatePage />);
    const amount = await screen.findByDisplayValue("10");
    await user.clear(amount);
    await user.type(amount, "1,50");
    expect(screen.getByText(/O valor mínimo é/)).toHaveTextContent(brl("2,00"));
  });

  it("shows what the creator receives after the platform fee", async () => {
    const { user } = renderWithClient(<DonatePage />);
    await screen.findByRole("heading", { name: /Ana Live/ });
    await user.click(await screen.findByRole("button", { name: "R$ 50" }));
    // 3% of R$ 50 = R$ 1.50
    expect(screen.getByText("Ana Live recebe").nextElementSibling).toHaveTextContent(brl("48,50"));
  });

  it("updates the live alert preview", async () => {
    const { user } = renderWithClient(<DonatePage />);
    await user.type(await screen.findByLabelText("Seu nome"), "Marina");
    await user.type(screen.getByLabelText("Mensagem"), "Bora!");
    // The preview card re-mounts with an exit animation, so the old card can still be in the DOM.
    const preview = within(screen.getByText("Prévia do alerta na live").parentElement!);
    expect((await preview.findAllByText("Marina")).length).toBeGreaterThan(0);
    expect(preview.getAllByText("Bora!").length).toBeGreaterThan(0);
  });

  it("keeps the Pix button disabled until the API can create donations (BE-03)", async () => {
    renderWithClient(<DonatePage />);
    expect(await screen.findByRole("button", { name: /Gerar Pix/ })).toBeDisabled();
  });

  it("replaces an old slug in the address bar with the current one", async () => {
    nav.slug = "ana-antiga";
    const replace = vi.spyOn(window.history, "replaceState");
    renderWithClient(<DonatePage />);
    await screen.findByRole("heading", { name: /Ana Live/ });
    expect(replace).toHaveBeenCalledWith(null, "", "/doar/ana-live");
  });

  it("shows a not-found page for unknown creators", async () => {
    nav.slug = "ninguem";
    renderWithClient(<DonatePage />);
    expect(await screen.findByRole("heading", { name: "Página não encontrada" })).toBeInTheDocument();
  });
});
