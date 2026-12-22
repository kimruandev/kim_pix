import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { donation, platform, publicRecipient as ana, voice } from "@/test/fixtures";
import { problem, server } from "@/test/server";
import { renderWithClient } from "@/test/render";
import DonatePage from "./page";

const nav = vi.hoisted(() => ({ slug: "ana-live", push: vi.fn() }));
vi.mock("next/navigation", () => ({ useParams: () => ({ slug: nav.slug }), useRouter: () => ({ push: nav.push }) }));

const voices = [
  voice("v-ana", { name: "Ana" }),
  voice("v-robo", { name: "Robô", category: "CHARACTER", tier: "PREMIUM", minAmount: "15.00" }),
  voice("v-leo", { name: "Léo", gender: "MALE", tier: "INTERMEDIATE", minAmount: "5.00" }),
];

let sent: Record<string, unknown> | null;
beforeEach(() => {
  nav.slug = "ana-live";
  nav.push.mockReset();
  sent = null;
  server.use(
    http.get("*/api/v1/public/platform-info", () => HttpResponse.json(platform)),
    http.get("*/api/v1/public/recipients/:slug", ({ params }) =>
      params.slug === "ana-live" || params.slug === "ana-antiga" ? HttpResponse.json(ana) : problem(404, "recipient-not-found"),
    ),
    http.get("*/api/v1/public/recipients/:slug/voices", () => HttpResponse.json(voices)),
    // Numbers no local formula would produce, to prove the page only shows what the backend says.
    http.get("*/api/v1/public/recipients/:slug/quote", ({ request }) => {
      const q = new URL(request.url).searchParams;
      return HttpResponse.json(
        q.get("donorPaysFee") === "true"
          ? { amount: q.get("amount"), donorPaysFee: true, fee: "7.77", net: q.get("amount"), total: "88.88" }
          : { amount: q.get("amount"), donorPaysFee: false, fee: "1.23", net: "45.67", total: q.get("amount") },
      );
    }),
    http.post("*/api/v1/public/donations", async ({ request }) => {
      sent = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json(donation(), { status: 201 });
    }),
  );
});

const brl = (v: string) => new RegExp(`R\\$\\s${v.replace(".", "\\.")}`);
const setAmount = async (user: ReturnType<typeof renderWithClient>["user"], v: string) => {
  const input = screen.getByRole("textbox", { name: "Valor" });
  await user.clear(input);
  await user.type(input, v);
};
async function open() {
  const r = renderWithClient(<DonatePage />);
  await screen.findByRole("heading", { name: /Ana Live/ });
  return r;
}

describe("DonatePage", () => {
  it("shows the creator's public profile", async () => {
    await open();
    expect(screen.getByLabelText("Verificado")).toBeInTheDocument();
    expect(screen.getByText("Lives de música toda sexta.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Twitch/ })).toHaveAttribute("href", "https://www.twitch.tv/ana_live");
  });

  it("offers exactly the amounts the backend suggests, or none", async () => {
    const { unmount } = await open();
    expect(screen.getAllByRole("button", { name: /^R\$/ }).map((b) => b.textContent?.replace(/\s/, " "))).toEqual(["R$ 10", "R$ 20", "R$ 50"]);
    unmount();
    server.use(http.get("*/api/v1/public/recipients/:slug", () => HttpResponse.json({ ...ana, suggestedAmounts: [] })));
    await open();
    expect(screen.queryByRole("button", { name: /^R\$/ })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Valor" })).toHaveValue("2,00");
  });

  it("blocks amounts below the creator's minimum", async () => {
    const { user } = await open();
    await setAmount(user, "1,50");
    expect(screen.getByText(/O valor mínimo é/)).toHaveTextContent(brl("2,00"));
    expect(screen.getByRole("button", { name: /Gerar Pix/ })).toBeDisabled();
  });

  it("shows fee, net and total from the backend quote", async () => {
    const { user } = await open();
    await waitFor(() => expect(screen.getByText("Taxa da plataforma").nextElementSibling).toHaveTextContent(brl("1,23")));
    expect(screen.getByText("Ana Live recebe").nextElementSibling).toHaveTextContent(brl("45,67"));
    await user.click(screen.getByRole("checkbox", { name: /pagar a taxa/ }));
    await waitFor(() => expect(screen.getByText("Total a pagar").nextElementSibling).toHaveTextContent(brl("88,88")));
  });

  it("only offers voices when there is a message", async () => {
    const { user } = await open();
    expect(screen.queryByText("Voz que lê sua mensagem")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/Mensagem/), "Oi");
    expect(await screen.findByRole("radio", { name: /Ana/ })).toBeChecked();
  });

  it("locks voices above the amount and switches when it drops", async () => {
    const { user } = await open();
    await user.type(screen.getByLabelText(/Mensagem/), "Oi");
    const robot = await screen.findByRole("radio", { name: /Robô/ });
    expect(robot).toBeDisabled();
    expect(robot.closest("label")).toHaveTextContent(brl("15,00"));

    await user.click(screen.getByRole("button", { name: /R\$\s20/ }));
    await user.click(robot);
    expect(robot).toBeChecked();

    await user.click(screen.getByRole("button", { name: /R\$\s10/ }));
    expect(robot).not.toBeChecked();
    expect(screen.getByRole("status")).toHaveTextContent("Trocamos para Ana.");
  });

  it("warns that a small donation is read only in part", async () => {
    const { user } = await open();
    await setAmount(user, "5");
    await user.type(screen.getByLabelText(/Mensagem/), "uma mensagem com mais de vinte letras");
    expect(await screen.findByText(/lê só os primeiros 20 caracteres/)).toBeInTheDocument();
  });

  it("requires the terms, then creates the donation and opens the payment page", async () => {
    const { user } = await open();
    await user.type(screen.getByLabelText("Seu nome"), "Marina");
    await user.type(screen.getByLabelText(/Mensagem/), "Bora!");
    await screen.findByRole("radio", { name: /Ana/ });
    await user.click(screen.getByRole("button", { name: /Gerar Pix/ }));
    expect(screen.getByText("É preciso aceitar os termos para doar.")).toBeInTheDocument();
    expect(sent).toBeNull();

    await user.click(screen.getByRole("checkbox", { name: /aceito os termos/ }));
    await user.click(screen.getByRole("button", { name: /Gerar Pix/ }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/doacao/tok-1"));
    expect(sent).toEqual({
      slug: "ana-live",
      amount: "10.00",
      donorPaysFee: false,
      donorName: "Marina",
      message: "Bora!",
      voiceId: "v-ana",
      receiptEmail: null,
      acceptTerms: true,
    });
  });

  it("explains a voice that needs a larger amount and reloads the voices", async () => {
    let voiceCalls = 0;
    server.use(
      http.get("*/api/v1/public/recipients/:slug/voices", () => (voiceCalls++, HttpResponse.json(voices))),
      http.post("*/api/v1/public/donations", () => problem(400, "voice-amount-too-low", { detail: "A voz Rex está disponível a partir de R$ 15,00.", minAmount: "15.00" })),
    );
    const { user } = await open();
    await user.click(screen.getByRole("checkbox", { name: /aceito os termos/ }));
    await user.click(screen.getByRole("button", { name: /Gerar Pix/ }));
    expect(await screen.findByText("A voz Rex está disponível a partir de R$ 15,00.")).toBeInTheDocument();
    await waitFor(() => expect(voiceCalls).toBe(2));
  });

  it("updates the live alert preview", async () => {
    const { user } = await open();
    await user.type(screen.getByLabelText("Seu nome"), "Marina");
    await user.type(screen.getByLabelText(/Mensagem/), "Bora!");
    const preview = within(screen.getByText("Prévia do alerta na live").parentElement!);
    expect((await preview.findAllByText("Marina")).length).toBeGreaterThan(0);
    expect(preview.getAllByText("Bora!").length).toBeGreaterThan(0);
  });

  it("replaces an old slug in the address bar with the current one", async () => {
    nav.slug = "ana-antiga";
    const replace = vi.spyOn(window.history, "replaceState");
    await open();
    expect(replace).toHaveBeenCalledWith(null, "", "/doar/ana-live");
  });

  it("shows a not-found page for unknown creators", async () => {
    nav.slug = "ninguem";
    renderWithClient(<DonatePage />);
    expect(await screen.findByRole("heading", { name: "Página não encontrada" })).toBeInTheDocument();
  });
});
