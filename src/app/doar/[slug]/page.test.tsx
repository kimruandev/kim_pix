import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { account, donation, platform, publicRecipient as ana, voice } from "@/test/fixtures";
import { problem, server } from "@/test/server";
import { renderWithClient } from "@/test/render";
import DonatePage from "./page";

const nav = vi.hoisted(() => ({ slug: "ana-live", push: vi.fn() }));
vi.mock("next/navigation", () => ({ useParams: () => ({ slug: nav.slug }), useRouter: () => ({ push: nav.push }) }));

/** The backend says which voices the amount unlocks and which one is the default. */
const voices = (amount: string) => [
  voice("v-ana", { name: "Ana", isDefault: true }),
  voice("v-robo", { name: "Robô", category: "CHARACTER", tier: "PREMIUM", minAmount: "15.00", available: Number(amount) >= 15 }),
  voice("v-leo", { name: "Léo", gender: "MALE", tier: "INTERMEDIATE", minAmount: "5.00", available: Number(amount) >= 5 }),
];
const terms = (document: string, version: string) => ({ version, content: `# ${document}\n\nTexto ${version}` });

let sent: Record<string, unknown> | null;
beforeEach(() => {
  nav.slug = "ana-live";
  nav.push.mockReset();
  sent = null;
  server.use(
    http.get("*/api/v1/me", () => problem(401, "unauthenticated")),
    http.get("*/api/v1/public/platform-info", () => HttpResponse.json(platform)),
    http.get("*/api/v1/public/recipients/:slug", ({ params }) =>
      params.slug === "ana-live" || params.slug === "ana-antiga" ? HttpResponse.json(ana) : problem(404, "recipient-not-found"),
    ),
    http.get("*/api/v1/public/recipients/:slug/voices", ({ request }) => HttpResponse.json(voices(new URL(request.url).searchParams.get("amount")!))),
    http.get("*/api/v1/public/terms/donor", () => HttpResponse.json(terms("Termos de Uso do Doador", "d1"))),
    http.get("*/api/v1/public/terms/privacy", () => HttpResponse.json(terms("Política de Privacidade", "p1"))),
    // Numbers no local formula would produce, to prove the page only shows what the backend says.
    http.get("*/api/v1/public/recipients/:slug/quote", ({ request }) => {
      const q = new URL(request.url).searchParams;
      return HttpResponse.json(
        q.get("donorPaysFee") === "true"
          ? { amount: q.get("amount"), donorPaysFee: true, fee: "7.77", net: q.get("amount"), total: "88.88", voiceMaxChars: null }
          : { amount: q.get("amount"), donorPaysFee: false, fee: "1.23", net: "45.67", total: q.get("amount"), voiceMaxChars: q.get("amount") === "5.00" ? 20 : null },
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

/** The voices start as one line: a click shows them all. */
const openVoices = async (user: ReturnType<typeof renderWithClient>["user"]) => user.click(await screen.findByRole("button", { name: /^Ana/, expanded: false }));

describe("DonatePage", () => {
  it("invites only visitors to create a page", async () => {
    await open();
    expect(await screen.findByRole("link", { name: "Crie sua página" })).toBeInTheDocument();
  });

  it("does not invite someone who is signed in", async () => {
    server.use(http.get("*/api/v1/me", () => HttpResponse.json(account)));
    await open();
    await screen.findByRole("checkbox", { name: "Usar o nome da minha conta" }); // the session is known
    expect(screen.queryByRole("link", { name: "Crie sua página" })).not.toBeInTheDocument();
  });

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
    server.use(http.get("*/api/v1/public/recipients/:slug", () => HttpResponse.json({ ...ana, suggestedAmounts: [], defaultAmount: "2.00" })));
    await open();
    expect(screen.queryByRole("button", { name: /^R\$/ })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Valor" })).toHaveValue("2,00");
  });

  it("masks the amount as a price, with no maximum of its own", async () => {
    const { user } = await open();
    const input = screen.getByRole("textbox", { name: "Valor" });
    await user.click(input);
    await user.keyboard("1"); // replaces the initial amount
    expect(input).toHaveValue("0,01");
    await user.keyboard("234a.56");
    expect(input).toHaveValue("1.234,56");
    await user.keyboard("{Backspace}");
    expect(input).toHaveValue("123,45");
    await waitFor(() => expect(screen.getByText("Total a pagar").nextElementSibling).toHaveTextContent(brl("123,45")));

    await user.click(screen.getByRole("checkbox", { name: /aceito os termos/ }));
    await setAmount(user, "99.999,00");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Gerar Pix/ })).toBeEnabled();
    expect(screen.queryByText(/máximo/)).not.toBeInTheDocument();
  });

  it("blocks amounts below the creator's minimum", async () => {
    const { user } = await open();
    await user.click(screen.getByRole("checkbox", { name: /aceito os termos/ }));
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

  it("previews an example until the donor writes a message", async () => {
    const { user } = await open();
    expect(screen.getByText("Sua mensagem aparece aqui ✨")).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Mensagem/), "Oi");
    expect(screen.queryByText("Sua mensagem aparece aqui ✨")).not.toBeInTheDocument();
  });

  it("offers the voices before a message is written", async () => {
    const { user } = await open();
    const ana = await screen.findByRole("button", { name: /^Ana/, expanded: false });
    expect(ana).not.toHaveFocus(); // the page has just opened
    expect(screen.queryByRole("radio", { name: /Ana/ })).not.toBeInTheDocument();
    await user.click(ana);
    expect(screen.getByRole("radio", { name: /Ana/ })).toBeChecked();
    expect(screen.getByText(/Sem mensagem, o alerta aparece sem voz/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Mensagem/), "Oi");
    expect(screen.queryByText(/Sem mensagem, o alerta aparece sem voz/)).not.toBeInTheDocument();
  });

  it("shrinks the voices to the chosen one, and opens them again", async () => {
    const { user } = await open();
    await openVoices(user);
    await user.click(screen.getByRole("radio", { name: /Léo/ }));
    expect(screen.queryByRole("radio", { name: /Ana/ })).not.toBeInTheDocument();
    const chosen = screen.getByRole("button", { name: /^Léo/, expanded: false });
    expect(chosen).toHaveFocus();

    await user.click(chosen);
    const leo = screen.getByRole("radio", { name: /Léo/ });
    expect(leo).toBeChecked();
    expect(leo).toHaveFocus();
    await user.click(leo); // keeping the same voice also closes the list
    expect(screen.getByRole("button", { name: /^Léo/, expanded: false })).toBeInTheDocument();
  });

  it("locks voices above the amount and switches when it drops", async () => {
    const { user } = await open();
    await user.type(screen.getByLabelText(/Mensagem/), "Oi");
    await openVoices(user);
    const robot = await screen.findByRole("radio", { name: /Robô/ });
    expect(robot).toBeDisabled();
    expect(robot.closest("label")).toHaveTextContent(brl("15,00"));

    await user.click(screen.getByRole("button", { name: /R\$\s20/ }));
    await waitFor(() => expect(robot).toBeEnabled());
    await user.click(robot);
    expect(screen.getByRole("button", { name: /^Robô/, expanded: false })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /R\$\s10/ }));
    expect(await screen.findByRole("button", { name: /^Ana/, expanded: false })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/Trocamos para Ana/);
  });

  it("warns that a small donation is read only in part", async () => {
    const { user } = await open();
    await setAmount(user, "5,00");
    await user.type(screen.getByLabelText(/Mensagem/), "uma mensagem com mais de vinte letras");
    expect(await screen.findByText(/lê só os primeiros 20 caracteres/)).toBeInTheDocument();
  });

  it("requires the terms, then creates the donation and opens the payment page", async () => {
    const { user } = await open();
    await user.type(screen.getByLabelText("Seu nome"), "Marina");
    await user.type(screen.getByLabelText(/Mensagem/), "Bora!");
    await screen.findByRole("button", { name: /^Ana/, expanded: false });
    const submit = screen.getByRole("button", { name: /Gerar Pix/ });
    const accept = screen.getByRole("checkbox", { name: /aceito os termos/ });
    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText("Seu nome"), "{Enter}");
    expect(sent).toBeNull();

    await user.click(accept);
    expect(submit).toBeEnabled();
    await user.click(accept);
    expect(submit).toBeDisabled();
    await user.click(accept);
    await user.click(screen.getByRole("button", { name: /Gerar Pix/ }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/doacao/tok-1"));
    expect(sent).toEqual({
      slug: "ana-live",
      amount: "10.00",
      donorPaysFee: false,
      donorName: "Marina",
      message: "Bora!",
      voiceId: null,
      receiptEmail: null,
      acceptTerms: true,
      acceptedTermsVersion: "d1",
      acceptedPrivacyVersion: "p1",
    });
  });

  it("explains a voice that needs a larger amount and reloads the voices", async () => {
    let voiceCalls = 0;
    server.use(
      http.get("*/api/v1/public/recipients/:slug/voices", () => (voiceCalls++, HttpResponse.json(voices("10.00")))),
      http.post("*/api/v1/public/donations", () => problem(400, "voice-amount-too-low", { detail: "A voz Rex está disponível a partir de R$ 15,00.", minAmount: "15.00" })),
    );
    const { user } = await open();
    await user.click(screen.getByRole("checkbox", { name: /aceito os termos/ }));
    await user.click(screen.getByRole("button", { name: /Gerar Pix/ }));
    expect(await screen.findByText("A voz Rex está disponível a partir de R$ 15,00.")).toBeInTheDocument();
    await waitFor(() => expect(voiceCalls).toBe(2));
  });

  it("lets the donor read both documents before accepting", async () => {
    const { user } = await open();
    await user.click(await screen.findByRole("button", { name: "Política de Privacidade" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("Texto p1");
  });

  it("loads the new text and asks again when the terms changed meanwhile", async () => {
    let version = "d1";
    server.use(
      http.get("*/api/v1/public/terms/donor", () => HttpResponse.json(terms("Termos de Uso do Doador", version))),
      http.post("*/api/v1/public/donations", async ({ request }) => {
        sent = (await request.json()) as Record<string, unknown>;
        if (sent.acceptedTermsVersion === "d2") return HttpResponse.json(donation(), { status: 201 });
        version = "d2";
        return problem(409, "terms-outdated", { detail: "Os termos mudaram.", outdatedDocument: "DONOR", currentVersion: "d2" });
      }),
    );
    const { user } = await open();
    const accept = screen.getByRole("checkbox", { name: /aceito os termos/ });
    await user.click(accept);
    await user.click(screen.getByRole("button", { name: /Gerar Pix/ }));
    expect(await screen.findByText("Os termos mudaram.")).toBeInTheDocument();
    expect(accept).not.toBeChecked();

    await user.click(accept);
    await user.click(screen.getByRole("button", { name: /Gerar Pix/ }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/doacao/tok-1"));
  });

  it("fills the receipt e-mail with the account's one when a signed-in donor asks for it", async () => {
    server.use(http.get("*/api/v1/me", () => HttpResponse.json(account)));
    const { user } = await open();
    const box = await screen.findByRole("checkbox", { name: "Usar o e-mail da minha conta" });
    const receipt = screen.getByLabelText(/E-mail para o recibo/);
    expect(receipt).toHaveValue("");

    await user.click(box);
    expect(receipt).toHaveValue(account.email);
    await user.type(receipt, "x"); // typing another address takes the choice back
    expect(box).not.toBeChecked();
    await user.click(box);
    await user.click(box);
    expect(receipt).toHaveValue("");

    await user.click(box);
    await user.click(screen.getByRole("checkbox", { name: /aceito os termos/ }));
    await user.click(screen.getByRole("button", { name: /Gerar Pix/ }));
    await waitFor(() => expect(sent).toMatchObject({ receiptEmail: account.email }));
  });

  it("fills the name with the account's one when a signed-in donor asks for it", async () => {
    server.use(http.get("*/api/v1/me", () => HttpResponse.json(account)));
    const { user } = await open();
    const box = await screen.findByRole("checkbox", { name: "Usar o nome da minha conta" });
    const donor = screen.getByLabelText("Seu nome");
    expect(donor).toHaveValue("");

    await user.click(box);
    expect(donor).toHaveValue(account.displayName);
    await user.type(donor, "x"); // typing another name takes the choice back
    expect(box).not.toBeChecked();
    await user.click(box);

    await user.click(screen.getByRole("checkbox", { name: /aceito os termos/ }));
    await user.click(screen.getByRole("button", { name: /Gerar Pix/ }));
    await waitFor(() => expect(sent).toMatchObject({ donorName: account.displayName }));
  });

  it("does not offer the account's name or e-mail to a visitor", async () => {
    await open();
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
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
