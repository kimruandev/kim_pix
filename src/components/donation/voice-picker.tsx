"use client";

import { ChevronDown, Lock, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { fromAmount } from "@/components/voices/labels";
import { SampleButton } from "@/components/voices/sample-button";
import type { PublicVoice } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/texts/provider";

/** The donor's choice while the amount allows it, otherwise the backend's default. Both rules come in each voice. */
export function resolveVoice(voices: PublicVoice[], chosenId: string | null) {
  const chosen = voices.find((v) => v.id === chosenId);
  const voice = chosen?.available ? chosen : voices.find((v) => v.isDefault);
  return { voice: voice ?? null, replaced: chosen && !chosen.available ? chosen : null };
}

/** Starts as one line with the current voice, and shrinks back to it after a click. Arrow keys only move between voices, so they keep it open. */
export function VoicePicker({
  voices,
  selected,
  replaced,
  onSelect,
}: {
  voices: PublicVoice[];
  selected: PublicVoice | null;
  /** The donor's choice, when the amount no longer reaches it. */
  replaced: PublicVoice | null;
  onSelect: (id: string) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  /** After the donor's first click here. Before it, nothing may take the focus. */
  const [used, setUsed] = useState(false);
  const pointer = useRef(false);
  const characters = voices.filter((v) => v.category === "CHARACTER");
  const standard = voices.filter((v) => v.category !== "CHARACTER");
  const option = (v: PublicVoice) => (
    <VoiceOption
      key={v.id}
      voice={v}
      allowed={!!v.available}
      selected={v.id === selected?.id}
      focus={used && v.id === selected?.id}
      onSelect={() => onSelect(v.id)}
      onClick={() => {
        if (!pointer.current) return;
        onSelect(v.id); // also when it was already selected as the default
        setUsed(true);
        setOpen(false);
      }}
    />
  );

  return (
    <fieldset className="space-y-3" onPointerDown={() => (pointer.current = true)} onKeyDown={() => (pointer.current = false)}>
      <legend className="mb-1.5 text-sm font-medium text-ink-300">{t("components.donation.voice-picker.voz-que-le-sua-mensagem")}</legend>
      {replaced && (
        <p role="status" className="rounded-xl border border-amber-400/25 bg-amber-400/8 px-3 py-2 text-xs text-amber-200">
          {selected
            ? t("components.donation.voice-picker.trocamos-para", { name: replaced.name, price: fromAmount(t, replaced.minAmount), newName: selected.name })
            : t("components.donation.voice-picker.aumente-o-valor-para-a-mensagem", { name: replaced.name, price: fromAmount(t, replaced.minAmount) })}
        </p>
      )}
      {!open && selected ? (
        <ChosenVoice
          voice={selected}
          focus={used}
          onOpen={() => {
            setUsed(true);
            setOpen(true);
          }}
        />
      ) : (
        <>
          {characters.length > 0 && (
            <div className="rounded-2xl border border-volt-500/30 bg-gradient-to-br from-volt-600/15 to-brand-500/8 p-3">
              <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-volt-400 uppercase">
                <Sparkles className="size-3.5" />{" "}{t("components.donation.voice-picker.personagens")}
              </p>
              <div className="grid gap-2">{characters.map(option)}</div>
            </div>
          )}
          {standard.length > 0 && <div className="grid gap-2 sm:grid-cols-2">{standard.map(option)}</div>}
        </>
      )}
    </fieldset>
  );
}

function useVoiceDetails(v: PublicVoice) {
  const t = useT();
  return v.category === "CHARACTER" ? t.code("VoiceCategory", v.category) : `${t.code("VoiceGender", v.gender)} · ${t.code("VoiceTier", v.tier)}`;
}

function ChosenVoice({ voice: v, focus, onOpen }: { voice: PublicVoice; focus: boolean; onOpen: () => void }) {
  const details = useVoiceDetails(v);
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-xl border border-brand-400 bg-brand-400/10 pr-2">
      <button type="button" autoFocus={focus} aria-expanded={false} onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-2.5 pl-3 text-left">
        <ChevronDown className="size-4 shrink-0 text-brand-300" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-white">{v.name}</span>
          <span className="block text-xs text-ink-400">{details}</span>
        </span>
      </button>
      <SampleButton url={v.sampleUrl} name={v.name} />
    </div>
  );
}

function VoiceOption({
  voice: v,
  allowed,
  selected,
  focus,
  onSelect,
  onClick,
}: {
  voice: PublicVoice;
  allowed: boolean;
  selected: boolean;
  focus: boolean;
  onSelect: () => void;
  onClick: () => void;
}) {
  const t = useT();
  const details = useVoiceDetails(v);
  const character = v.category === "CHARACTER";
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-2 rounded-xl border pr-2 transition",
        selected ? "border-brand-400 bg-brand-400/10" : "border-white/10 bg-ink-850",
        allowed && !selected && "hover:border-white/25",
      )}
    >
      <label className={cn("flex min-w-0 flex-1 items-center gap-2.5 pl-3", character ? "py-4" : "py-2.5", allowed ? "cursor-pointer" : "cursor-not-allowed opacity-60")}>
        <input type="radio" name="voice" className="size-4 shrink-0 accent-brand-400" checked={selected} disabled={!allowed} autoFocus={focus} onChange={onSelect} onClick={onClick} />
        <span className="min-w-0">
          <span className={cn("block truncate font-semibold text-white", character ? "text-base" : "text-sm")}>{v.name}</span>
          <span className="flex items-center gap-1 text-xs text-ink-400">
            {allowed ? (
              details
            ) : (
              <>
                <Lock className="size-3 shrink-0" /> {fromAmount(t, v.minAmount)}
              </>
            )}
          </span>
        </span>
      </label>
      <SampleButton url={v.sampleUrl} name={v.name} />
    </div>
  );
}
