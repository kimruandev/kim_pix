"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Palette } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AlertCard } from "@/components/donation/alert-card";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Checkbox, Field, FormError } from "@/components/ui/form";
import { Segmented } from "@/components/ui/segmented";
import { errorText, isApiError } from "@/lib/api/client";
import { overlay } from "@/lib/api/endpoints";
import { qk } from "@/lib/api/queries";
import type { AlertAppearance, OverlayResponse } from "@/lib/api/types";
import { useFormRules, useT } from "@/lib/texts/provider";

const TEXT_SIZES: AlertAppearance["textSize"][] = ["SMALL", "MEDIUM", "LARGE"];
const BACKGROUNDS: AlertAppearance["background"][] = ["NONE", "COLOR"];

/** How the alerts look on the live. The preview has the proportions of the OBS source and changes before saving. */
export function AppearanceCard({ o }: { o: OverlayResponse }) {
  const t = useT();
  const qc = useQueryClient();
  const { min, max } = useFormRules().alertBackgroundOpacity;
  const [look, setLook] = useState(o.appearance);
  const set = (patch: Partial<AlertAppearance>) => setLook((l) => ({ ...l, ...patch }));

  const save = useMutation({
    mutationFn: (next: AlertAppearance | null) => (next ? overlay.setAppearance(next) : overlay.resetAppearance()),
    onSuccess: (data) => {
      toast.success(t("painel.overlay.aparencia-salva"));
      qc.setQueryData(qk.overlay, data);
    },
  });
  const fields = isApiError(save.error) ? save.error.fieldErrors : {};
  const changed = (Object.keys(look) as (keyof AlertAppearance)[]).some((k) => look[k] !== o.appearance[k]);

  return (
    <Card>
      <CardHeader icon={<Palette className="size-5" />} title={t("painel.overlay.aparencia")} description={t("painel.overlay.aparencia-explicacao")} />
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          noValidate
          className="min-w-0 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(look);
          }}
        >
          <Field label={t("painel.overlay.aparencia-tamanho")} hint={t("painel.overlay.aparencia-tamanho-ajuda")} error={fields.textSize}>
            <Segmented
              label={t("painel.overlay.aparencia-tamanho")}
              options={TEXT_SIZES.map((value) => ({ value, label: t(`enum.AlertTextSize.${value}`) }))}
              value={look.textSize}
              onChange={(textSize) => set({ textSize })}
            />
          </Field>
          <Field label={t("painel.overlay.aparencia-fundo")} error={fields.background}>
            <Segmented
              label={t("painel.overlay.aparencia-fundo")}
              options={BACKGROUNDS.map((value) => ({ value, label: t(`enum.AlertBackground.${value}`) }))}
              value={look.background}
              onChange={(background) => set({ background })}
            />
          </Field>
          {look.background === "COLOR" && (
            <>
              <ColorField id="background-color" label={t("painel.overlay.aparencia-cor-do-fundo")} value={look.backgroundColor} onChange={(backgroundColor) => set({ backgroundColor })} error={fields.backgroundColor} />
              <Field htmlFor="background-opacity" label={t("painel.overlay.aparencia-opacidade", { opacity: look.backgroundOpacity })} error={fields.backgroundOpacity}>
                <input
                  id="background-opacity"
                  type="range"
                  min={min}
                  max={max}
                  value={look.backgroundOpacity}
                  onChange={(e) => set({ backgroundOpacity: Number(e.target.value) })}
                  className="w-full max-w-xs cursor-pointer accent-brand-400"
                />
              </Field>
            </>
          )}
          <ColorField id="text-color" label={t("painel.overlay.aparencia-cor-do-texto")} value={look.textColor} onChange={(textColor) => set({ textColor })} error={fields.textColor} />
          <div className="space-y-3">
            {look.highlightColor ? (
              <ColorField id="highlight-color" label={t("painel.overlay.aparencia-cor-do-destaque")} value={look.highlightColor} onChange={(highlightColor) => set({ highlightColor })} error={fields.highlightColor} />
            ) : (
              <p className="text-sm font-medium text-ink-300">{t("painel.overlay.aparencia-cor-do-destaque")}</p>
            )}
            <Checkbox
              label={t("painel.overlay.aparencia-cores-do-kimpix")}
              checked={!look.highlightColor}
              onChange={(e) => set({ highlightColor: e.target.checked ? null : (o.appearance.highlightColor ?? look.textColor) })}
            />
          </div>
          <Checkbox label={t("painel.overlay.aparencia-icone")} checked={look.showIcon} onChange={(e) => set({ showIcon: e.target.checked })} />
          {save.error && !Object.keys(fields).some((f) => f in look) && <FormError>{errorText(save.error)}</FormError>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={!changed} loading={save.isPending && save.variables !== null}>
              {t("painel.overlay.aparencia-salvar")}
            </Button>
            {!o.defaultAppearance && (
              <Button type="button" variant="ghost" disabled={save.isPending} onClick={() => save.mutate(null)}>
                {t("painel.overlay.aparencia-voltar-ao-padrao")}
              </Button>
            )}
          </div>
        </form>
        <div className="min-w-0 max-lg:order-first">
          <p className="mb-2 text-sm font-semibold text-white">{t("painel.overlay.previa")}</p>
          {/* From light to dark, as a game may be, to show whether the text can be read. */}
          <div
            className="@container-size grid w-full place-items-center overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(90deg,#f1f5f9,#84cc16_35%,#3b82f6_65%,#0f172a)]"
            style={{ aspectRatio: `${o.recommendedWidth} / ${o.recommendedHeight}` }}
          >
            <div className="w-full p-[3cqw] text-[length:min(4.5cqw,6cqh)]">
              <AlertCard appearance={look} name={t("painel.overlay.aparencia-nome-de-exemplo")} amount={10} message={t("painel.overlay.aparencia-mensagem-de-exemplo")} />
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function ColorField({ id, label, value, onChange, error }: { id: string; label: string; value: string; onChange: (color: string) => void; error?: string }) {
  return (
    <Field htmlFor={id} label={label} error={error}>
      <div className="flex items-center gap-3">
        <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-10 w-16 cursor-pointer rounded-lg border border-white/10 bg-ink-850 p-1" />
        <span className="font-mono text-sm text-ink-300">{value}</span>
      </div>
    </Field>
  );
}
