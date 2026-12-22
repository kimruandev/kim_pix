import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeEventSource } from "@/test/fake-event-source";
import { server } from "@/test/server";
import { startOverlay, type OverlayView } from "./overlay-player";

const audios: { url: string; onended?: () => void; pause: ReturnType<typeof vi.fn> }[] = [];
const alert = (id: string, extra = {}) => ({
  id,
  kind: "DONATION",
  donorName: "Maria",
  amount: "10.00",
  message: "Oi",
  audioUrl: null,
  youtube: null,
  durationSeconds: 8,
  ...extra,
});

let view: OverlayView;
let acks: { id: unknown; key: string | null }[];
let stop: () => void;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  FakeEventSource.count = 0;
  audios.length = 0;
  acks = [];
  vi.stubGlobal("EventSource", FakeEventSource);
  vi.stubGlobal(
    "Audio",
    class {
      pause = vi.fn();
      onended?: () => void;
      constructor(public url: string) {
        audios.push(this);
      }
      play = () => Promise.resolve();
    },
  );
  server.use(
    http.post("*/api/v1/overlay/alerts/:id/ack", ({ params, request }) => {
      acks.push({ id: params.id, key: request.headers.get("X-Overlay-Key") });
      return new HttpResponse(null, { status: 204 });
    }),
  );
  stop = startOverlay("s/1", (v) => (view = v));
});
afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("startOverlay", () => {
  it("shows the alert for its whole duration, then confirms it", async () => {
    expect(FakeEventSource.last.url).toBe("/api/v1/overlay/stream?key=s%2F1");
    FakeEventSource.last.emit("alert", alert("a1", { audioUrl: "/api/v1/overlay/alerts/a1/audio" }));
    expect(view.alert?.id).toBe("a1");
    expect(audios[0].url).toBe("/api/v1/overlay/alerts/a1/audio?key=s%2F1");
    vi.advanceTimersByTime(7999);
    expect(view.alert?.id).toBe("a1");
    vi.advanceTimersByTime(1);
    expect(view.alert).toBeNull();
    vi.useRealTimers();
    await vi.waitFor(() => expect(acks).toEqual([{ id: "a1", key: "s/1" }]));
  });

  it("hides a skipped alert without confirming it", async () => {
    FakeEventSource.last.emit("alert", alert("a1", { audioUrl: "/x" }));
    FakeEventSource.last.emit("skip", { id: "other" });
    expect(view.alert?.id).toBe("a1");
    FakeEventSource.last.emit("skip", { id: "a1" });
    expect(view.alert).toBeNull();
    expect(audios[0].pause).toHaveBeenCalled();
    vi.advanceTimersByTime(20_000);
    vi.useRealTimers();
    await new Promise((r) => setTimeout(r, 50));
    expect(acks).toEqual([]);
  });

  it("stops only the sound when the voice is muted", () => {
    FakeEventSource.last.emit("alert", alert("a1", { audioUrl: "/x" }));
    FakeEventSource.last.emit("voice", { muted: true });
    expect(audios[0].pause).toHaveBeenCalled();
    expect(view.alert?.id).toBe("a1");
  });

  const youtube = { videoId: "v1", title: "Vídeo", startSeconds: 5, playSeconds: 30 };

  it("starts the video at once without a voice, and only after the voice when there is one", () => {
    FakeEventSource.last.emit("alert", alert("a1", { youtube }));
    expect(view.video).toBe(true);
    FakeEventSource.last.emit("skip", { id: "a1" });
    expect(view.video).toBe(false);

    FakeEventSource.last.emit("alert", alert("a2", { youtube, audioUrl: "/x" }));
    expect(view.video).toBe(false);
    audios[0].onended!();
    expect(view.video).toBe(true);
  });

  it("goes on to the video when the voice is muted", () => {
    FakeEventSource.last.emit("alert", alert("a1", { youtube, audioUrl: "/x" }));
    FakeEventSource.last.emit("voice", { muted: true });
    expect(audios[0].pause).toHaveBeenCalled();
    expect(view.video).toBe(true);
  });

  it("does not play a repeated alert twice, but confirms it again", async () => {
    FakeEventSource.last.emit("alert", alert("a1"));
    vi.advanceTimersByTime(4000);
    FakeEventSource.last.emit("alert", alert("a1")); // still on screen: the clock does not restart
    vi.advanceTimersByTime(4000);
    expect(view.alert).toBeNull();
    FakeEventSource.last.emit("alert", alert("a1"));
    expect(view.alert).toBeNull();
    vi.useRealTimers();
    await vi.waitFor(() => expect(acks).toHaveLength(2));
  });

  it("opens the stream again after the server refuses it", () => {
    FakeEventSource.last.readyState = FakeEventSource.CLOSED;
    FakeEventSource.last.onerror!();
    expect(view.connected).toBe(false);
    vi.advanceTimersByTime(3000);
    expect(FakeEventSource.count).toBe(2);
  });
});
