"use client";

import { useEffect, useRef } from "react";

const BARS = 28;
const EVERY_MS = 60;
/** Speech is far from the maximum volume: without this the bars would barely move. */
const GAIN = 5;

/** Moves with the donor's own voice, so flat bars mean the microphone is not picking anything up. */
export function SoundWaves({ stream }: { stream: MediaStream }) {
  const bars = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (typeof AudioContext === "undefined") return;
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    const source = context.createMediaStreamSource(stream);
    source.connect(analyser); // not to the speakers: the donor would hear an echo
    void context.resume().catch(() => {});

    const samples = new Uint8Array(analyser.fftSize);
    const levels = new Array<number>(BARS).fill(0);
    const timer = setInterval(() => {
      analyser.getByteTimeDomainData(samples);
      const volume = Math.sqrt(samples.reduce((sum, x) => sum + ((x - 128) / 128) ** 2, 0) / samples.length);
      levels.shift();
      levels.push(Math.min(1, volume * GAIN));
      levels.forEach((level, i) => {
        const bar = bars.current?.children[i] as HTMLElement | undefined;
        if (bar) bar.style.transform = `scaleY(${Math.max(0.1, level)})`;
      });
    }, EVERY_MS);

    return () => {
      clearInterval(timer);
      source.disconnect();
      void context.close().catch(() => {});
    };
  }, [stream]);

  return (
    <span ref={bars} aria-hidden data-testid="sound-waves" className="flex h-10 w-full items-center gap-1">
      {Array.from({ length: BARS }, (_, i) => (
        <span key={i} className="h-full flex-1 rounded-full bg-gradient-to-b from-brand-300 to-volt-500 transition-transform duration-75" style={{ transform: "scaleY(0.1)" }} />
      ))}
    </span>
  );
}
