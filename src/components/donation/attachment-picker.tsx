"use client";

import { CirclePlay, Loader2, Lock, Mic, Pause, Play, RotateCcw, Square, Trash2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { SoundWaves } from "@/components/donation/sound-waves";
import type { Recorder, Recording } from "@/components/donation/use-recorder";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import type { AttachmentOptions } from "@/lib/api/types";
import { formatBRL } from "@/lib/format";
import { useFormRules, useT } from "@/lib/texts/provider";
import { cn } from "@/lib/utils";

export type AttachmentKind = "none" | "youtube" | "audio";

/** A video or a recorded audio to go with the donation. What is offered, and from which amount, comes in `options`. */
export function AttachmentPicker({
  options,
  kind,
  onKind,
  displayName,
  link,
  onLink,
  linkError,
  recorder,
  sending,
  sentSeconds,
}: {
  options: AttachmentOptions;
  kind: AttachmentKind;
  onKind: (kind: AttachmentKind) => void;
  displayName: string;
  link: string;
  onLink: (link: string) => void;
  linkError?: string;
  recorder: Recorder;
  /** The audio is on its way to the backend. */
  sending: boolean;
  /** The duration the backend measured, once the audio was sent. */
  sentSeconds?: number;
}) {
  const t = useT();
  const { youtubeUrl } = useFormRules();
  const { youtube, audio } = options;
  if (!youtube.enabled && !audio.enabled) return null;
  const chosen = kind === "none" ? null : options[kind];
  const from = (minAmount: string) => t("components.donation.donation-attachment.disponivel-a-partir-de", { minAmount: formatBRL(minAmount) });
  const busy = recorder.left !== null || recorder.starting || sending;

  return (
    <fieldset className="space-y-3">
      <legend className="mb-1.5 text-sm font-medium text-ink-300">{t("components.donation.donation-attachment.titulo")}</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        <Option checked={kind === "none"} disabled={busy} onSelect={() => onKind("none")} label={t("components.donation.donation-attachment.nenhum")} />
        {youtube.enabled && (
          <Option
            checked={kind === "youtube"}
            disabled={busy || !youtube.available}
            onSelect={() => onKind("youtube")}
            icon={<CirclePlay className="size-4" />}
            label={t("components.donation.donation-attachment.youtube")}
            locked={youtube.available ? undefined : from(youtube.minAmount)}
          />
        )}
        {audio.enabled && (
          <Option
            checked={kind === "audio"}
            disabled={busy || !audio.available}
            onSelect={() => onKind("audio")}
            icon={<Mic className="size-4" />}
            label={t("components.donation.donation-attachment.audio")}
            locked={audio.available ? undefined : from(audio.minAmount)}
          />
        )}
      </div>

      {chosen && !chosen.available && (
        <p role="status" className="rounded-xl border border-amber-400/25 bg-amber-400/8 px-3 py-2 text-xs text-amber-200">
          {from(chosen.minAmount)}
        </p>
      )}

      {kind === "youtube" && youtube.available && (
        <Panel>
          <Field label={t("components.donation.donation-attachment.link-do-video")} htmlFor="youtube" error={linkError} hint={t("components.donation.donation-attachment.duracao-do-video", { maxSeconds: youtube.maxSeconds })}>
            <Input
              id="youtube"
              type="url"
              autoComplete="off"
              value={link}
              maxLength={youtubeUrl.maxLength}
              onChange={(e) => onLink(e.target.value)}
              placeholder={t("components.donation.donation-attachment.exemplo-de-link")}
              aria-invalid={!!linkError}
            />
          </Field>
          <p className="text-xs text-ink-400">{t("components.donation.donation-attachment.aviso-do-youtube", { displayName })}</p>
        </Panel>
      )}

      {kind === "audio" && audio.available && (
        <Panel>
          {recorder.microphone && <SoundWaves stream={recorder.microphone} />}
          {recorder.left !== null ? (
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" size="sm" variant="danger" onClick={recorder.stop}>
                <Square className="size-3.5" />{" "}{t("components.donation.donation-attachment.parar")}
              </Button>
              <span className="flex items-center gap-2 text-sm font-semibold text-red-200" role="status">
                <span className="size-2 animate-pulse rounded-full bg-red-400" />
                {t("components.donation.donation-attachment.gravando")}
              </span>
              <span className="text-xs text-ink-400" role="timer">
                {t("components.donation.donation-attachment.tempo-restante", { remainingSeconds: recorder.left })}
              </span>
            </div>
          ) : recorder.recording ? (
            <Player
              key={recorder.recording.url}
              recording={recorder.recording}
              seconds={sentSeconds ?? recorder.recording.seconds}
              disabled={sending}
              onDelete={recorder.clear}
              onAgain={() => recorder.start(audio.contentTypes, audio.maxSeconds)}
            />
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" size="sm" loading={recorder.starting} onClick={() => recorder.start(audio.contentTypes, audio.maxSeconds)}>
                <Mic className="size-3.5" />{" "}{t("components.donation.donation-attachment.gravar")}
              </Button>
              <span className="text-xs text-ink-400">{t("components.donation.donation-attachment.duracao-do-audio", { maxSeconds: audio.maxSeconds })}</span>
            </div>
          )}
          {sending && (
            <p role="status" className="flex items-center gap-2 text-xs text-ink-300">
              <Loader2 className="size-3.5 animate-spin" />{" "}{t("components.donation.donation-attachment.enviando-audio")}
            </p>
          )}
          {recorder.error && (
            <p role="alert" className="text-xs text-red-300">
              {t(recorder.error)}
            </p>
          )}
          {!audio.messageAllowed && <p className="text-xs text-ink-400">{t("components.donation.donation-attachment.audio-no-lugar-da-mensagem")}</p>}
          <p className="text-xs text-amber-200">{t("components.donation.donation-attachment.audio-pode-ser-recusado", { displayName })}</p>
        </Panel>
      )}
    </fieldset>
  );
}

const Panel = ({ children }: { children: ReactNode }) => <div className="space-y-3 rounded-2xl border border-white/8 bg-ink-950/70 p-4">{children}</div>;

function Option({ checked, disabled, onSelect, icon, label, locked }: { checked: boolean; disabled: boolean; onSelect: () => void; icon?: ReactNode; label: string; locked?: string }) {
  return (
    <label
      className={cn(
        "flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 transition",
        checked ? "border-brand-400 bg-brand-400/10" : "border-white/10 bg-ink-850",
        disabled ? "cursor-not-allowed" : "cursor-pointer hover:border-white/25",
        locked && "opacity-60",
      )}
    >
      <input type="radio" name="attachment" className="size-4 shrink-0 accent-brand-400" checked={checked} disabled={disabled} onChange={onSelect} />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-white">
          {icon}
          {label}
        </span>
        {locked && (
          <span className="flex items-center gap-1 text-xs text-ink-400">
            <Lock className="size-3 shrink-0" />
            {locked}
          </span>
        )}
      </span>
    </label>
  );
}

function Player({ recording, seconds, disabled, onDelete, onAgain }: { recording: Recording; seconds: number; disabled: boolean; onDelete: () => void; onAgain: () => void }) {
  const t = useT();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-brand-300">{t("components.donation.donation-attachment.audio-pronto", { durationSeconds: seconds })}</p>
      <audio ref={audio} src={recording.url} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={() => (playing ? audio.current?.pause() : void audio.current?.play().catch(() => setPlaying(false)))}>
          {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          {playing ? t("components.donation.donation-attachment.pausar") : t("components.donation.donation-attachment.ouvir")}
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={onAgain}>
          <RotateCcw className="size-3.5" />{" "}{t("components.donation.donation-attachment.gravar-de-novo")}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={onDelete}>
          <Trash2 className="size-3.5" />{" "}{t("components.donation.donation-attachment.apagar")}
        </Button>
      </div>
    </div>
  );
}
