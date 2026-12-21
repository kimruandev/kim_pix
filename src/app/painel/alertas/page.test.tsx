import { act, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AlertQueueState, AlertView } from "@/lib/api/types";
import { FakeEventSource } from "@/test/fake-event-source";
import { creator } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { server } from "@/test/server";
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
  voiceFailed: false,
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
});
