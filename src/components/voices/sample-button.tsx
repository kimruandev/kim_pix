"use client";

import { Loader2, Square, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/texts/provider";

/** The sample playing now, so two voices never talk at the same time. */
let current: { audio: HTMLAudioElement; reset: () => void } | null = null;

function stopCurrent() {
  if (!current) return;
  const { audio, reset } = current;
  current = null;
  audio.pause();
  reset();
}

/** "Ouvir": plays a voice sample. The backend answers 503 when it can't generate it right now. */
export function SampleButton({ url, name, className }: { url: string; name: string; className?: string }) {
  const t = useT();
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const mine = useRef<HTMLAudioElement | null>(null);

  function play() {
    stopCurrent();
    const audio = new Audio(url);
    mine.current = audio;
    current = { audio, reset: () => setState("idle") };
    setState("loading");
    const active = () => current?.audio === audio;
    audio.onplaying = () => active() && setState("playing");
    audio.onended = () => active() && stopCurrent();
    // An HTTP error reaches both onerror and the rejected play(): the first one handles it.
    const fail = () => {
      if (!active()) return;
      stopCurrent();
      toast.error(t("components.voices.sample-button.nao-deu-para-tocar-esta-voz"), { id: "voice-sample" });
    };
    audio.onerror = fail;
    audio.play().catch(fail);
  }

  useEffect(
    () => () => {
      if (current && current.audio === mine.current) stopCurrent();
    },
    [],
  );

  const Icon = state === "loading" ? Loader2 : state === "playing" ? Square : Volume2;
  return (
    <button
      type="button"
      onClick={state === "idle" ? play : stopCurrent}
      aria-label={state === "idle" ? t("components.voices.sample-button.ouvir", { name }) : t("components.voices.sample-button.parar", { name })}
      className={cn(
        "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-white/6 px-2.5 text-xs font-semibold text-ink-100 transition hover:bg-white/12",
        className,
      )}
    >
      <Icon className={cn("size-3.5", state === "loading" && "animate-spin")} />
      {state === "idle" ? t("components.voices.sample-button.ouvir-2") : t("components.voices.sample-button.parar-2")}
    </button>
  );
}
