import { act, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AlertQueueState, AlertView } from "@/lib/api/types";
import { FakeEventSource } from "@/test/fake-event-source";
import { creator } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";
import AlertsPage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const alert = (id: string, extra: Partial<AlertView> = {}): AlertView => ({
  id,
  kind: "DONATION",
  status: "QUEUED",
  donorName: id,
  amount: "10.00",
  message: null,
  canReplay: false,
  canSkip: true,
  voiceFailed: false,
  hasRecordedAudio: false,
  canApprove: false,
  canReject: false,
  approvalDeadlineAt: null,
  youtube: null,
  durationSeconds: 8,
  queuedAt: "2026-12-21T12:00:00Z",
  showingAt: null,
  finishedAt: null,
  ...extra,
});
const queue = (extra: Partial<AlertQueueState> = {}): AlertQueueState => ({
  live: true,
  paused: false,
  voiceMuted: false,
  showing: null,
  queued: [],
  awaitingApproval: [],
  recent: [],
  ...extra,
});

beforeEach(() => {
  vi.stubGlobal("EventSource", FakeEventSource);
  server.use(
    http.get("*/api/v1/recipients/me", () => HttpResponse.json(creator)),
    http.get("*/api/v1/recipients/me/alerts", () => HttpResponse.json(queue())),
  );
});

describe("AlertsPage", () => {
  it("lets the backend say what can be skipped", async () => {
    server.use(
      http.get("*/api/v1/recipients/me/alerts", () =>
        HttpResponse.json(queue({ showing: alert("Maria", { status: "SHOWING", canSkip: false }), queued: [alert("João"), alert("Pedro", { canSkip: false })] })),
      ),
    );
    renderWithClient(<AlertsPage />);
    expect(await screen.findByRole("button", { name: "Pular doação" })).toBeDisabled();
    expect(screen.getAllByRole("button", { name: "Pular" })).toHaveLength(1);
  });

  it("only refreshes the queue when the alert ended before the click", async () => {
    document.cookie = "XSRF-TOKEN=t";
    let ended = false;
    server.use(
      http.get("*/api/v1/recipients/me/alerts", () => HttpResponse.json(ended ? queue() : queue({ showing: alert("Maria", { status: "SHOWING" }) }))),
      http.post("*/api/v1/recipients/me/alerts/:id/skip", () => {
        ended = true;
        return problem(409, "alert-not-skippable", { detail: "Este alerta já saiu da fila." });
      }),
    );
    const error = vi.spyOn(toast, "error");
    const { user } = renderWithClient(<AlertsPage />);
    await screen.findByText("Maria");
    await user.click(screen.getByRole("button", { name: "Pular doação" }));
    expect(await screen.findByText("Nenhum alerta na tela.")).toBeInTheDocument();
    expect(error).not.toHaveBeenCalled();
  });

  it("skips the donation on screen, and only then", async () => {
    document.cookie = "XSRF-TOKEN=t";
    let skipped: unknown;
    server.use(
      http.post("*/api/v1/recipients/me/alerts/:id/skip", ({ params }) => {
        skipped = params.id;
        return HttpResponse.json(queue({ recent: [alert("Maria", { status: "SKIPPED" })] }));
      }),
    );
    const { user } = renderWithClient(<AlertsPage />);
    const button = await screen.findByRole("button", { name: "Pular doação" });
    expect(button).toBeDisabled();
    act(() => FakeEventSource.last.emit("queue", queue({ showing: alert("Maria", { status: "SHOWING" }) })));
    await screen.findByText("Maria");
    expect(button).toBeEnabled();
    await user.click(button);
    expect(await screen.findByText("Nenhum alerta na tela.")).toBeInTheDocument();
    expect(skipped).toBe("Maria");
    expect(button).toBeDisabled();
  });

  it("follows the queue events in real time", async () => {
    renderWithClient(<AlertsPage />);
    await screen.findByText("Nenhum alerta na tela.");
    act(() => FakeEventSource.last.emit("queue", queue({ showing: alert("Maria", { status: "SHOWING" }), queued: [alert("João")] })));
    expect(await screen.findByText("Maria")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Na fila (1)" })).toBeInTheDocument();
  });

  it("offers replay only when allowed, and retry when the voice failed", async () => {
    let replayed: unknown;
    server.use(
      http.get("*/api/v1/recipients/me/alerts", () =>
        HttpResponse.json(
          queue({
            recent: [alert("Maria", { status: "SHOWN", canReplay: true, voiceFailed: true }), alert("Teste", { status: "SHOWN", kind: "TEST" })],
          }),
        ),
      ),
      http.post("*/api/v1/recipients/me/alerts/:id/replay", ({ params }) => {
        replayed = params.id;
        return HttpResponse.json(queue({ queued: [alert("Maria", { kind: "REPLAY" })] }));
      }),
    );
    const { user } = renderWithClient(<AlertsPage />);
    const failed = (await screen.findByText("voz falhou")).closest("li")!;
    expect(within(screen.getByText("Teste").closest("li")!).queryByRole("button")).not.toBeInTheDocument();
    await user.click(within(failed).getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByRole("heading", { name: "Na fila (1)" })).toBeInTheDocument();
    expect(replayed).toBe("Maria");
  });

  it("lets the creator listen, approve and reject recorded audios", async () => {
    const waiting = (id: string) =>
      alert(id, { status: "AWAITING_APPROVAL", hasRecordedAudio: true, canApprove: true, canReject: true, approvalDeadlineAt: "2026-12-21T12:10:00Z" });
    const calls: string[] = [];
    server.use(
      http.get("*/api/v1/recipients/me/alerts", () => HttpResponse.json(queue({ awaitingApproval: [waiting("Maria"), waiting("João")] }))),
      http.post("*/api/v1/recipients/me/alerts/:id/:action", ({ params }) => {
        calls.push(`${params.action} ${params.id}`);
        return params.action === "approve"
          ? HttpResponse.json(queue({ awaitingApproval: [waiting("João")], queued: [alert("Maria", { hasRecordedAudio: true })] }))
          : HttpResponse.json(queue({ queued: [alert("Maria"), alert("João")] }));
      }),
    );
    const { user } = renderWithClient(<AlertsPage />);
    expect(await screen.findByRole("heading", { name: "Esperando sua aprovação (2)" })).toBeInTheDocument();
    const row = (name: string) => within(screen.getByText(name).closest("li")!);
    expect(row("Maria").getByLabelText("Ouvir")).toHaveAttribute("src", "/api/v1/recipients/me/alerts/Maria/audio");
    expect(row("Maria").getByText(/Aprove até/)).toBeInTheDocument();

    await user.click(row("Maria").getByRole("button", { name: "Aprovar" }));
    expect(await screen.findByRole("heading", { name: "Esperando sua aprovação (1)" })).toBeInTheDocument();
    await user.click(row("João").getByRole("button", { name: "Recusar" }));
    expect(await screen.findByRole("heading", { name: "Na fila (2)" })).toBeInTheDocument();
    expect(screen.queryByText(/Esperando sua aprovação/)).not.toBeInTheDocument();
    expect(calls).toEqual(["approve Maria", "reject João"]);
  });

  it("shows the title of the video", async () => {
    const youtube = { videoId: "v", title: "Me at the zoo", startSeconds: 0, playSeconds: 30 };
    server.use(http.get("*/api/v1/recipients/me/alerts", () => HttpResponse.json(queue({ queued: [alert("Maria", { youtube })] }))));
    renderWithClient(<AlertsPage />);
    expect(await screen.findByText("vídeo: Me at the zoo")).toBeInTheDocument();
  });
});
