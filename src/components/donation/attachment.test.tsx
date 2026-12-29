import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { donation, platform, publicRecipient, voice } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";
import { DonationForm } from "./donation-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const track = { stop: vi.fn() };
const getUserMedia = vi.fn();
class FakeRecorder {
  static isTypeSupported = (type: string) => type === "audio/mp4"; // as Safari
  state = "inactive";
  ondataavailable?: (e: { data: Blob }) => void;
  onstop?: () => void;
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["som"]) });
    this.onstop?.();
  }
}

let sent: Record<string, unknown>[];
let uploads: string[];
let messageAllowed: boolean;
beforeEach(() => {
  sent = [];
  uploads = [];
  messageAllowed = false;
  track.stop.mockReset();
  getUserMedia.mockReset().mockResolvedValue({ getTracks: () => [track] });
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
  URL.createObjectURL = () => "blob:rec";
  URL.revokeObjectURL = vi.fn();
  server.use(
    http.get("*/api/v1/me", () => problem(401, "unauthenticated")),
    http.get("*/api/v1/public/recipients/:slug/voices", () => HttpResponse.json([voice("Ana", { isDefault: true })])),
    http.get("*/api/v1/public/terms/:doc", () => HttpResponse.json({ version: "1", content: "# Termos" })),
    http.get("*/api/v1/public/recipients/:slug/quote", ({ request }) => {
      const amount = new URL(request.url).searchParams.get("amount")!;
      const available = Number(amount) >= 7; // a limit only the backend knows
      return HttpResponse.json({
        amount, donorPaysFee: false, fee: "0.30", net: "9.70", total: amount, voiceMaxChars: null,
        attachments: {
          youtube: { enabled: true, available, minAmount: "7.00", maxSeconds: 30 },
          audio: { enabled: true, available, minAmount: "7.00", maxSeconds: 45, maxBytes: 1000, messageAllowed, contentTypes: ["audio/webm", "audio/mp4"] },
        },
      });
    }),
    http.post("*/api/v1/public/recipients/:slug/audio-messages", async ({ request }) => {
      uploads.push(request.headers.get("Content-Type")!);
      return HttpResponse.json({ uploadToken: `up${uploads.length}`, durationSeconds: 3, expiresAt: "2099-01-01T00:00:00Z" }, { status: 201 });
    }),
    http.post("*/api/v1/public/donations", async ({ request }) => {
      sent.push((await request.json()) as Record<string, unknown>);
      return HttpResponse.json(donation(), { status: 201 });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function open() {
  const r = renderWithClient(<DonationForm recipient={publicRecipient} info={platform} header={null} />);
  await screen.findByRole("group", { name: "Quer mandar algo junto?" });
  await screen.findByRole("button", { name: "Termos" }).catch(() => null);
  await r.user.click(screen.getByRole("checkbox", { name: /aceito os termos/ }));
  return r;
}
const option = (name: RegExp) => screen.getByRole("radio", { name });
type User = Awaited<ReturnType<typeof open>>["user"];
async function record(user: User) {
  await user.click(option(/Áudio gravado/));
  await user.click(screen.getByRole("button", { name: "Gravar" }));
  await user.click(await screen.findByRole("button", { name: "Parar" }));
  await screen.findByText(/Áudio pronto/);
}
const donate = (user: User) => user.click(screen.getByRole("button", { name: /Gerar Pix/ }));

describe("donation attachments", () => {
  it("sends the YouTube link as typed and shows the backend's refusal next to it", async () => {
    server.use(
      http.post("*/api/v1/public/donations", async ({ request }) => {
        sent.push((await request.json()) as Record<string, unknown>);
        return problem(400, "youtube-link-invalid", { fieldErrors: { youtubeUrl: "Cole um link do YouTube." } });
      }),
    );
    const { user } = await open();
    await user.click(option(/Vídeo do YouTube/));
    await user.type(screen.getByLabelText("Link do vídeo"), "https://example.com/v?t=90");
    await donate(user);
    expect(await screen.findByText("Cole um link do YouTube.")).toBeInTheDocument();
    expect(sent[0]).toMatchObject({ youtubeUrl: "https://example.com/v?t=90" });
    expect(sent[0]).not.toHaveProperty("audioUploadToken");
  });

  it("records, uploads and sends the audio instead of the voice", async () => {
    const { user } = await open();
    await user.type(screen.getByLabelText(/Mensagem/), "Oi");
    expect(await screen.findByText("Voz que lê sua mensagem")).toBeInTheDocument();
    await user.click(option(/Áudio gravado/));
    expect(screen.queryByLabelText(/Mensagem/)).not.toBeInTheDocument();
    expect(screen.getByText(/toca no lugar da mensagem e da voz/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Gerar Pix/ })).toBeDisabled(); // nothing recorded yet
    await record(user);
    expect(track.stop).toHaveBeenCalled(); // microphone off
    expect(screen.queryByText("Voz que lê sua mensagem")).not.toBeInTheDocument();
    expect(uploads).toHaveLength(0); // only when the donor confirms
    await donate(user);
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(uploads[0]).toMatch(/^multipart\/form-data; boundary=/);
    expect(sent[0]).toMatchObject({ audioUploadToken: "up1", voiceId: null, message: null });
  });

  it("brings the message back when the donor gives up the audio", async () => {
    const { user } = await open();
    await user.type(screen.getByLabelText(/Mensagem/), "Oi");
    await record(user);
    await user.click(option(/Nada/));
    expect(screen.getByLabelText(/Mensagem/)).toHaveValue("Oi");
    expect(screen.getByText("Voz que lê sua mensagem")).toBeInTheDocument();
    await donate(user);
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ message: "Oi" });
    expect(sent[0]).not.toHaveProperty("audioUploadToken");
  });

  it("sends the message with the audio if the backend allows it", async () => {
    messageAllowed = true;
    const { user } = await open();
    await user.type(screen.getByLabelText(/Mensagem/), "Oi");
    await record(user);
    expect(screen.getByLabelText(/Mensagem/)).toHaveValue("Oi");
    expect(screen.queryByText(/toca no lugar da mensagem e da voz/)).not.toBeInTheDocument();
    await donate(user);
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ audioUploadToken: "up1", message: "Oi" });
  });

  it("follows a rule that changed while the page was open, keeping the upload", async () => {
    messageAllowed = true;
    server.use(
      http.post("*/api/v1/public/donations", async ({ request }) => {
        sent.push((await request.json()) as Record<string, unknown>);
        if (sent.length > 1) return HttpResponse.json(donation(), { status: 201 });
        messageAllowed = false;
        return problem(400, "audio-message-conflict", { detail: "O áudio vai no lugar da mensagem.", fieldErrors: { message: "O áudio vai no lugar da mensagem." } });
      }),
    );
    const { user } = await open();
    await user.type(screen.getByLabelText(/Mensagem/), "Oi");
    await record(user);
    await donate(user);
    await waitFor(() => expect(screen.queryByLabelText(/Mensagem/)).not.toBeInTheDocument());
    expect(screen.getByText("O áudio vai no lugar da mensagem.")).toBeInTheDocument();
    await donate(user);
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]).toMatchObject({ audioUploadToken: "up1", message: null });
  });

  it("shows the sound waves only while recording", async () => {
    const { user } = await open();
    await user.click(option(/Áudio gravado/));
    expect(screen.queryByTestId("sound-waves")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Gravar" }));
    expect(await screen.findByTestId("sound-waves")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Parar" }));
    expect(screen.queryByTestId("sound-waves")).not.toBeInTheDocument();
  });

  it("reuses the upload after an unrelated refusal, and uploads again when it expired", async () => {
    const answers = [
      () => problem(503, "pix-unavailable"),
      () => problem(400, "audio-upload-expired"),
      () => HttpResponse.json(donation(), { status: 201 }),
    ];
    server.use(
      http.post("*/api/v1/public/donations", async ({ request }) => {
        sent.push((await request.json()) as Record<string, unknown>);
        return answers[sent.length - 1]();
      }),
    );
    const { user } = await open();
    await record(user);
    await donate(user);
    await screen.findByText("Erro pix-unavailable");
    await donate(user);
    await waitFor(() => expect(sent.map((x) => x.audioUploadToken)).toEqual(["up1", "up1", "up2"]));
  });

  it("keeps the recording but does not send it when the amount no longer allows it", async () => {
    const { user } = await open();
    await record(user);
    const amount = screen.getByRole("textbox", { name: "Valor" });
    await user.clear(amount);
    await user.type(amount, "5,00");
    expect(await screen.findByRole("status")).toHaveTextContent(/Disponível a partir de R\$\s7,00/);
    await donate(user);
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).not.toHaveProperty("audioUploadToken");
    expect(uploads).toHaveLength(0);

    await user.clear(amount);
    await user.type(amount, "9,00");
    expect(await screen.findByText(/Áudio pronto/)).toBeInTheDocument();
  });

  it("explains a refused microphone", async () => {
    getUserMedia.mockRejectedValue(new DOMException("no", "NotAllowedError"));
    const { user } = await open();
    await user.click(option(/Áudio gravado/));
    await user.click(screen.getByRole("button", { name: "Gravar" }));
    expect(await screen.findByText(/não tem permissão para usar o microfone/)).toBeInTheDocument();
  });
});

describe("refused donation", () => {
  it.each([
    [429, "too-many-requests", { detail: "Muitas tentativas em pouco tempo. Aguarde 30 segundos e tente de novo.", retryAfterSeconds: 30 }, true],
    [413, "request-too-large", { detail: "O pedido é grande demais." }, false],
  ] as const)("shows the backend's words and keeps what was typed (%i)", async (status, code, extra, blocked) => {
    let calls = 0;
    server.use(
      http.post("*/api/v1/public/donations", () => {
        calls++;
        return problem(status, code, extra);
      }),
    );
    const { user } = await open();
    await user.type(screen.getByLabelText("Seu nome"), "<b>Ana</b>");
    await user.click(screen.getByRole("button", { name: "Gerar Pix" }));
    expect(await screen.findByText(extra.detail)).toBeInTheDocument();
    expect(screen.getByLabelText("Seu nome")).toHaveValue("<b>Ana</b>");
    expect(screen.getByText("<b>Ana</b>")).toBeInTheDocument(); // the preview shows it as text
    const button = await screen.findByRole("button", { name: /^Gerar Pix/ });
    if (blocked) await waitFor(() => expect(button).toBeDisabled());
    else expect(button).toBeEnabled();
    expect(calls).toBe(1);
  });
});
