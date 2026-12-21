"use client";

import { Lock, Sparkles } from "lucide-react";
import { fromAmount, genderLabels, tierLabels } from "@/components/voices/labels";
import { SampleButton } from "@/components/voices/sample-button";
import type { PublicVoice } from "@/lib/api/types";
import { toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const voiceAllowed = (v: PublicVoice, amount: number) => amount >= toNumber(v.minAmount);

/**
 * The voice that will read the message: the donor's choice while the amount allows it,
 * otherwise the first one that does (the same rule the backend applies without a voiceId).
 */
export function resolveVoice(voices: PublicVoice[], chosenId: string | null, amount: number) {
  const chosen = voices.find((v) => v.id === chosenId);
  const voice = chosen && voiceAllowed(chosen, amount) ? chosen : voices.find((v) => voiceAllowed(v, amount));
  return { voice: voice ?? null, replaced: chosen && chosen !== voice ? chosen : null };
}

export function VoicePicker({
  voices,
  amount,
  selected,
  replaced,
  onSelect,
}: {
  voices: PublicVoice[];
  amount: number;
  selected: PublicVoice | null;
  /** The donor's choice, when the amount no longer reaches it. */
  replaced: PublicVoice | null;
  onSelect: (id: string) => void;
}) {
  const characters = voices.filter((v) => v.category === "CHARACTER");
  const standard = voices.filter((v) => v.category !== "CHARACTER");
  const option = (v: PublicVoice) => (
    <VoiceOption key={v.id} voice={v} allowed={voiceAllowed(v, amount)} selected={v.id === selected?.id} onSelect={() => onSelect(v.id)} />
  );

  return (
    <fieldset className="space-y-3">
      <legend className="mb-1.5 text-sm font-medium text-ink-300">Voz que lê sua mensagem</legend>
      {replaced && (
        <p role="status" className="rounded-xl border border-amber-400/25 bg-amber-400/8 px-3 py-2 text-xs text-amber-200">
          {replaced.name} vale {fromAmount(replaced.minAmount)}.{" "}
          {selected ? `Trocamos para ${selected.name}.` : "Aumente o valor para a mensagem ser lida."}
        </p>
      )}
      {characters.length > 0 && (
        <div className="rounded-2xl border border-volt-500/30 bg-gradient-to-br from-volt-600/15 to-brand-500/8 p-3">
          <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-volt-400 uppercase">
            <Sparkles className="size-3.5" /> Personagens
          </p>
          <div className="grid gap-2 sm:grid-cols-2">{characters.map(option)}</div>
        </div>
      )}
      {standard.length > 0 && <div className="grid gap-2 sm:grid-cols-2">{standard.map(option)}</div>}
    </fieldset>
  );
}

function VoiceOption({ voice: v, allowed, selected, onSelect }: { voice: PublicVoice; allowed: boolean; selected: boolean; onSelect: () => void }) {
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
        <input type="radio" name="voice" className="size-4 shrink-0 accent-brand-400" checked={selected} disabled={!allowed} onChange={onSelect} />
        <span className="min-w-0">
          <span className={cn("block truncate font-semibold text-white", character ? "text-base" : "text-sm")}>{v.name}</span>
          <span className="flex items-center gap-1 text-xs text-ink-400">
            {allowed ? (
              character ? "personagem" : `${genderLabels[v.gender]} · ${tierLabels[v.tier]}`
            ) : (
              <>
                <Lock className="size-3 shrink-0" /> {fromAmount(v.minAmount)}
              </>
            )}
          </span>
        </span>
      </label>
      <SampleButton url={v.sampleUrl} name={v.name} />
    </div>
  );
}
