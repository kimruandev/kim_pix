import { openEventStream } from "@/lib/api/event-stream";
import type { OverlayAlert } from "@/lib/api/types";

export interface OverlayView {
  connected: boolean;
  alert: OverlayAlert | null;
  /** The browser refused to play sound before a click. Does not happen in OBS. */
  soundBlocked: boolean;
  /** The alert's video plays after the voice, or at once when there is none. */
  video: boolean;
}

const ACK_ATTEMPTS = 4;

/**
 * Plays the alert queue on the OBS page. The backend sends one alert at a time and only sends the next
 * after the confirmation (ack), so the alert is shown for exactly durationSeconds and then confirmed.
 */
export function startOverlay(secret: string, onChange: (view: OverlayView) => void) {
  const key = encodeURIComponent(secret);
  let view: OverlayView = { connected: false, alert: null, soundBlocked: false, video: false };
  let timer: ReturnType<typeof setTimeout> | undefined;
  let audio: HTMLAudioElement | null = null;
  let lastShown: string | null = null;
  let stopped = false;

  const update = (patch: Partial<OverlayView>) => {
    if (!stopped) onChange((view = { ...view, ...patch }));
  };

  function stopAudio() {
    audio?.pause();
    audio = null;
  }

  function startVideo() {
    if (view.alert?.youtube && !view.video) update({ video: true });
  }

  function playAudio(url: string) {
    const a = new Audio(`${url}?key=${key}`);
    audio = a;
    const finished = () => audio === a && startVideo();
    a.onended = finished;
    a.onerror = finished;
    a.play().then(
      () => update({ soundBlocked: false }),
      // Any other failure (e.g. the audio is gone): the alert goes on, only with text.
      (e: unknown) => {
        if (audio === a && e instanceof DOMException && e.name === "NotAllowedError") update({ soundBlocked: true });
        finished();
      },
    );
  }

  /** Without the ack the queue waits for the backend's timeout, so a network failure is worth a retry. */
  async function ack(id: string, attempt = 1): Promise<void> {
    try {
      const res = await fetch(`/api/v1/overlay/alerts/${id}/ack`, { method: "POST", headers: { "X-Overlay-Key": secret } });
      if (res.status < 500) return;
    } catch {
      // retried below
    }
    if (stopped || attempt >= ACK_ATTEMPTS) return;
    await new Promise((r) => setTimeout(r, 1000 * attempt));
    return ack(id, attempt + 1);
  }

  function hide() {
    clearTimeout(timer);
    stopAudio();
    update({ alert: null, video: false });
  }

  function show(alert: OverlayAlert) {
    if (view.alert?.id === alert.id) return; // sent again after a reconnection, still on screen
    if (lastShown === alert.id) return void ack(alert.id); // already shown: the ack got lost
    hide();
    lastShown = alert.id;
    update({ alert });
    if (alert.audioUrl) playAudio(alert.audioUrl);
    else startVideo();
    timer = setTimeout(() => {
      hide();
      void ack(alert.id);
    }, alert.durationSeconds * 1000);
  }

  const close = openEventStream(
    `/api/v1/overlay/stream?key=${key}`,
    {
      connected: () => update({ connected: true }),
      alert: (data) => show(JSON.parse(data) as OverlayAlert),
      skip: (data) => {
        if ((JSON.parse(data) as { id: string }).id === view.alert?.id) hide(); // no ack for a skipped alert
      },
      voice: (data) => {
        if ((JSON.parse(data) as { muted: boolean }).muted) {
          stopAudio();
          startVideo();
        }
      },
    },
    (connected) => update({ connected }),
  );

  return () => {
    stopped = true;
    clearTimeout(timer);
    stopAudio();
    close();
  };
}
