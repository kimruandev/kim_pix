"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Pencil, Plus, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageTitle } from "@/components/dashboard/page-title";
import { Button } from "@/components/ui/button";
import { Badge, Card, Skeleton } from "@/components/ui/card";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { CATEGORIES, fromAmount, GENDERS, PROVIDERS, TIERS } from "@/components/voices/labels";
import { SampleButton } from "@/components/voices/sample-button";
import { errorText, isApiError } from "@/lib/api/client";
import { admin } from "@/lib/api/endpoints";
import { qk, useAdminVoices } from "@/lib/api/queries";
import type { AdminVoice, AdminVoiceCreate, AdminVoiceUpdate } from "@/lib/api/types";
import { useFormRules, useT } from "@/lib/texts/provider";

export default function AdminVoicesPage() {
  const t = useT();
  const qc = useQueryClient();
  const { data, error } = useAdminVoices();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<AdminVoice | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: qk.adminVoices });

  const toggle = useMutation({
    mutationFn: (v: AdminVoice) => admin.updateVoice(v.id, { active: !v.active }),
    onError: (e) => toast.error(errorText(e)),
    onSettled: refresh,
  });

  return (
    <>
      <PageTitle
        title={t("painel.admin.vozes.catalogo-de-vozes")}
        action={
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" />{" "}{t("painel.admin.vozes.nova-voz")}
          </Button>
        }
      >
        {t("painel.admin.vozes.as-vozes-ativas-aparecem-para-todos")}
      </PageTitle>

      {data ? (
        <Card>
          <ul className="divide-y divide-white/6">
            {data.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <strong className="font-semibold text-white">{v.name}</strong>
                    <Badge tone={v.active ? "brand" : "neutral"}>{v.active ? t("painel.admin.vozes.ativa") : t("painel.admin.vozes.desativada")}</Badge>
                    {v.category === "CHARACTER" && (
                      <Badge tone="volt">
                        <Sparkles className="size-3" />{" "}{t("enum.VoiceCategory.CHARACTER")}
                      </Badge>
                    )}
                  </p>
                  <p className="mt-1 text-xs break-all text-ink-400">
                    {t("painel.admin.vozes.ordem", { gender: t.code("VoiceGender", v.gender), tier: t.code("VoiceTier", v.tier), price: fromAmount(t, v.minAmount), provider: t.code("VoiceProvider", v.provider), providerVoiceId: v.providerVoiceId, sortOrder: v.sortOrder })}
                  </p>
                  {!v.providerReady && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-amber-200">
                      <AlertTriangle className="size-3.5 shrink-0" />{" "}{t("painel.admin.vozes.nao-esta-configurado-esta-voz-nao", { provider: t.code("VoiceProvider", v.provider) })}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <SampleButton url={admin.voiceSampleUrl(v.id)} name={v.name} />
                  <Button size="sm" variant="ghost" onClick={() => setEditing(v)} aria-label={t("painel.admin.vozes.editar", { name: v.name })}>
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button size="sm" variant={v.active ? "danger" : "outline"} disabled={toggle.isPending} onClick={() => toggle.mutate(v)}>
                    {v.active ? t("painel.admin.vozes.desativar") : t("painel.admin.vozes.ativar")}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : error ? (
        <FormError>{errorText(error)}</FormError>
      ) : (
        <Skeleton className="h-96 rounded-2xl" />
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title={t("painel.admin.vozes.nova-voz")} description={t("painel.admin.vozes.ela-entra-desativada-ouca-antes-de")}>
        <CreateForm
          onDone={() => {
            setCreating(false);
            refresh();
          }}
        />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={t("painel.admin.vozes.editar", { name: editing?.name ?? "" })}>
        {editing && (
          <EditForm
            key={editing.id}
            v={editing}
            onDone={() => {
              setEditing(null);
              refresh();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function Options({ name, codes }: { name: string; codes: string[] }) {
  const t = useT();
  return codes.map((code) => (
    <option key={code} value={code}>
      {t.code(name, code)}
    </option>
  ));
}

function CreateForm({ onDone }: { onDone: () => void }) {
  const t = useT();
  const rules = useFormRules();
  const [v, setV] = useState<AdminVoiceCreate>({ name: "", provider: "ELEVENLABS", providerVoiceId: "", gender: "FEMALE", tier: "PREMIUM", category: null });
  const set = (patch: Partial<AdminVoiceCreate>) => setV((old) => ({ ...old, ...patch }));
  const create = useMutation({
    mutationFn: () => admin.createVoice({ ...v, name: v.name.trim(), providerVoiceId: v.providerVoiceId.trim() }),
    onSuccess: () => {
      toast.success(t("painel.admin.vozes.voz-criada-desativada-ouca-e-depois"));
      onDone();
    },
  });
  const fields = isApiError(create.error) ? create.error.fieldErrors : {};

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
      }}
    >
      <Field label={t("painel.admin.vozes.nome")} htmlFor="v-name" error={fields.name}>
        <Input id="v-name" required maxLength={rules.voiceName.maxLength} value={v.name} onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label={t("painel.admin.vozes.provedor")} htmlFor="v-provider">
          <Select id="v-provider" value={v.provider} onChange={(e) => set({ provider: e.target.value as AdminVoice["provider"] })}>
            <Options name="VoiceProvider" codes={PROVIDERS} />
          </Select>
        </Field>
        <Field label={t("painel.admin.vozes.codigo-no-provedor")} htmlFor="v-code" error={fields.providerVoiceId}>
          <Input id="v-code" required maxLength={rules.voiceProviderCode.maxLength} value={v.providerVoiceId} onChange={(e) => set({ providerVoiceId: e.target.value })} />
        </Field>
        <Field label={t("painel.admin.vozes.genero")} htmlFor="v-gender">
          <Select id="v-gender" value={v.gender} onChange={(e) => set({ gender: e.target.value as AdminVoice["gender"] })}>
            <Options name="VoiceGender" codes={GENDERS} />
          </Select>
        </Field>
        <Field label={t("painel.admin.vozes.nivel")} htmlFor="v-tier">
          <Select id="v-tier" value={v.tier} onChange={(e) => set({ tier: e.target.value as AdminVoice["tier"] })}>
            <Options name="VoiceTier" codes={TIERS} />
          </Select>
        </Field>
      </div>
      <Field label={t("painel.admin.vozes.categoria")} htmlFor="v-category">
        <Select id="v-category" value={v.category ?? ""} onChange={(e) => set({ category: (e.target.value || null) as AdminVoiceCreate["category"] })}>
          <option value="">{t("painel.admin.vozes.padrao-do-provedor")}</option>
          <Options name="VoiceCategory" codes={CATEGORIES} />
        </Select>
      </Field>
      <FormError>{!Object.keys(fields).length && create.error && errorText(create.error)}</FormError>
      <Button type="submit" className="w-full" loading={create.isPending} disabled={!v.name.trim() || !v.providerVoiceId.trim()}>
        {t("painel.admin.vozes.criar-voz")}
      </Button>
    </form>
  );
}

function EditForm({ v, onDone }: { v: AdminVoice; onDone: () => void }) {
  const t = useT();
  const rules = useFormRules();
  const [name, setName] = useState(v.name);
  const [tier, setTier] = useState(v.tier);
  const [order, setOrder] = useState(String(v.sortOrder));
  const save = useMutation({
    mutationFn: (body: AdminVoiceUpdate) => admin.updateVoice(v.id, body),
    onSuccess: () => {
      toast.success(t("painel.admin.vozes.voz-atualizada"));
      onDone();
    },
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({ name: name.trim(), tier, sortOrder: Number(order) });
      }}
    >
      <Field label={t("painel.admin.vozes.nome")} htmlFor="e-name">
        <Input id="e-name" required maxLength={rules.voiceName.maxLength} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label={t("painel.admin.vozes.nivel")} htmlFor="e-tier">
          <Select id="e-tier" value={tier} onChange={(e) => setTier(e.target.value as AdminVoice["tier"])}>
            <Options name="VoiceTier" codes={TIERS} />
          </Select>
        </Field>
        <Field label={t("painel.admin.vozes.ordem-2")} htmlFor="e-order">
          <Input id="e-order" type="number" required min={rules.voiceSortOrder.min} max={rules.voiceSortOrder.max} value={order} onChange={(e) => setOrder(e.target.value)} />
        </Field>
      </div>
      <FormError>{save.error && errorText(save.error)}</FormError>
      <Button type="submit" className="w-full" loading={save.isPending} disabled={!name.trim()}>
        {t("painel.admin.vozes.salvar")}
      </Button>
    </form>
  );
}
