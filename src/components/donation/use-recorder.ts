"use client";

import { useEffect, useRef, useState } from "react";
import type { TextKey } from "@/lib/texts/t";

export interface Recording {
  blob: Blob;
  /** Address to listen to it before sending. */
  url: string;
  seconds: number;
}

/** Enough for speech, and far below the size limit. */
const BITS_PER_SECOND = 64_000;

/**
 * Records the microphone. The recording lives only in this page's memory: it is personal data,
 * so it is never saved in the browser.
 */
export function useRecorder() {
  const [recording, setRecording] = useState<Recording | null>(null);
  /** Seconds left while recording, otherwise null. */
  const [left, setLeft] = useState<number | null>(null);
  /** The microphone while recording, to show its volume. */
  const [microphone, setMicrophone] = useState<MediaStream | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<TextKey | null>(null);
  const active = useRef<{ stop: () => void; discard: () => void } | null>(null);
  const url = useRef<string | null>(null);
  const unmounted = useRef(false);

  function clear() {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
    setRecording(null);
    setError(null);
  }

  useEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
      active.current?.discard();
      if (url.current) URL.revokeObjectURL(url.current);
    };
  }, []);

  async function start(contentTypes: string[], maxSeconds: number) {
    clear();
    const supported = typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices;
    const mimeType = supported ? contentTypes.find((x) => MediaRecorder.isTypeSupported(x)) : undefined;
    if (!mimeType) return setError("components.donation.donation-attachment.navegador-nao-grava");

    setStarting(true);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      const refused = e instanceof DOMException && e.name === "NotAllowedError";
      return setError(refused ? "components.donation.donation-attachment.microfone-recusado" : "components.donation.donation-attachment.microfone-nao-encontrado");
    } finally {
      setStarting(false);
    }
    const release = () => stream.getTracks().forEach((x) => x.stop());
    if (unmounted.current) return release(); // the donor left while the browser was asking

    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: BITS_PER_SECOND });
    const chunks: Blob[] = [];
    const startedAt = performance.now();
    const elapsed = () => (performance.now() - startedAt) / 1000;
    const tick = setInterval(() => setLeft(Math.max(0, Math.ceil(maxSeconds - elapsed()))), 250);
    const limit = setTimeout(() => stop(), maxSeconds * 1000);

    function stop() {
      if (recorder.state !== "inactive") recorder.stop();
    }
    function end() {
      clearInterval(tick);
      clearTimeout(limit);
      release();
      active.current = null;
    }
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      const seconds = Math.max(1, Math.round(elapsed()));
      end();
      setLeft(null);
      setMicrophone(null);
      const blob = new Blob(chunks, { type: mimeType });
      url.current = URL.createObjectURL(blob);
      setRecording({ blob, url: url.current, seconds });
    };
    active.current = {
      stop,
      discard: () => {
        recorder.onstop = null;
        stop();
        end();
      },
    };
    setLeft(maxSeconds);
    setMicrophone(stream);
    recorder.start();
  }

  return { recording, left, microphone, starting, error, start, stop: () => active.current?.stop(), clear };
}
export type Recorder = ReturnType<typeof useRecorder>;
