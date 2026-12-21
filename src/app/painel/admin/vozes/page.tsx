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
import { fromAmount, genderLabels, tierLabels } from "@/components/voices/labels";
import { SampleButton } from "@/components/voices/sample-button";
import { isApiError } from "@/lib/api/client";
import { admin } from "@/lib/api/endpoints";
import { qk, useAdminVoices } from "@/lib/api/queries";
import type { AdminVoice, AdminVoiceCreate, AdminVoiceUpdate } from "@/lib/api/types";

const providers: Record<AdminVoice["provider"], string> = { GOOGLE: "Google", AZURE: "Azure", ELEVENLABS: "ElevenLabs" };

export default function AdminVoicesPage() {
  const qc = useQueryClient();
  const { data, error } = useAdminVoices();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<AdminVoice | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: qk.adminVoices });

  const toggle = useMutation({
    mutationFn: (v: AdminVoice) => admin.updateVoice(v.id, { active: !v.active }),
    onError: (e) => toast.error(e.message),
    onSettled: refresh,
  });

  return (
    <>
      <PageTitle
        title="Catálogo de vozes"
        action={
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" /> Nova voz
          </Button>
        }
      >
        As vozes ativas aparecem para todos os criadores.
      </PageTitle>

      {data ? (
        <Card>
          <ul className="divide-y divide-white/6">
            {data.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <strong className="font-semibold text-white">{v.name}</strong>
                    <Badge tone={v.active ? "brand" : "neutral"}>{v.active ? "ativa" : "desativada"}</Badge>
                    {v.category === "CHARACTER" && (
                      <Badge tone="volt">
                        <Sparkles className="size-3" /> personagem
                      </Badge>
                    )}
                  </p>
                  <p className="mt-1 text-xs break-all text-ink-400">
                    {genderLabels[v.gender]} · {tierLabels[v.tier]} · {fromAmount(v.minAmount)} · {providers[v.provider]} {v.providerVoiceId} · ordem {v.sortOrder}
                  </p>
                  {!v.providerReady && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-amber-200">
                      <AlertTriangle className="size-3.5 shrink-0" /> {providers[v.provider]} não está configurado: esta voz não aparece para quem doa.
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <SampleButton url={admin.voiceSampleUrl(v.id)} name={v.name} />
                  <Button size="sm" variant="ghost" onClick={() => setEditing(v)} aria-label={`Editar ${v.name}`}>
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button size="sm" variant={v.active ? "danger" : "outline"} disabled={toggle.isPending} onClick={() => toggle.mutate(v)}>
                    {v.active ? "Desativar" : "Ativar"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : error ? (
        <FormError>{error.message}</FormError>
      ) : (
        <Skeleton className="h-96 rounded-2xl" />
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="Nova voz" description="Ela entra desativada: ouça antes de ativar.">
        <CreateForm
          onDone={() => {
            setCreating(false);
            refresh();
          }}
        />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={`Editar ${editing?.name ?? ""}`}>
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

function Options({ labels }: { labels: Record<string, string> }) {
  return Object.entries(labels).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}

function CreateForm({ onDone }: { onDone: () => void }) {
  const [v, setV] = useState<AdminVoiceCreate>({ name: "", provider: "ELEVENLABS", providerVoiceId: "", gender: "FEMALE", tier: "PREMIUM", category: null });
  const set = (patch: Partial<AdminVoiceCreate>) => setV((old) => ({ ...old, ...patch }));
  const create = useMutation({
    mutationFn: () => admin.createVoice({ ...v, name: v.name.trim(), providerVoiceId: v.providerVoiceId.trim() }),
    onSuccess: () => {
      toast.success("Voz criada, desativada. Ouça e depois ative.");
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
      <Field label="Nome" htmlFor="v-name" error={fields.name}>
        <Input id="v-name" required maxLength={40} value={v.name} onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Provedor" htmlFor="v-provider">
          <Select id="v-provider" value={v.provider} onChange={(e) => set({ provider: e.target.value as AdminVoice["provider"] })}>
            <Options labels={providers} />
          </Select>
        </Field>
        <Field label="Código no provedor" htmlFor="v-code" error={fields.providerVoiceId}>
          <Input id="v-code" required maxLength={100} value={v.providerVoiceId} onChange={(e) => set({ providerVoiceId: e.target.value })} />
        </Field>
        <Field label="Gênero" htmlFor="v-gender">
          <Select id="v-gender" value={v.gender} onChange={(e) => set({ gender: e.target.value as AdminVoice["gender"] })}>
            <Options labels={genderLabels} />
          </Select>
        </Field>
        <Field label="Nível" htmlFor="v-tier">
          <Select id="v-tier" value={v.tier} onChange={(e) => set({ tier: e.target.value as AdminVoice["tier"] })}>
            <Options labels={tierLabels} />
          </Select>
        </Field>
      </div>
      <Field label="Categoria" htmlFor="v-category">
        <Select id="v-category" value={v.category ?? ""} onChange={(e) => set({ category: (e.target.value || null) as AdminVoiceCreate["category"] })}>
          <Options labels={{ "": "Padrão do provedor", STANDARD: "Comum", CHARACTER: "Personagem" }} />
        </Select>
      </Field>
      <FormError>{!Object.keys(fields).length && create.error?.message}</FormError>
      <Button type="submit" className="w-full" loading={create.isPending} disabled={!v.name.trim() || !v.providerVoiceId.trim()}>
        Criar voz
      </Button>
    </form>
  );
}

function EditForm({ v, onDone }: { v: AdminVoice; onDone: () => void }) {
  const [name, setName] = useState(v.name);
  const [tier, setTier] = useState(v.tier);
  const [order, setOrder] = useState(String(v.sortOrder));
  const save = useMutation({
    mutationFn: (body: AdminVoiceUpdate) => admin.updateVoice(v.id, body),
    onSuccess: () => {
      toast.success("Voz atualizada.");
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
      <Field label="Nome" htmlFor="e-name">
        <Input id="e-name" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Nível" htmlFor="e-tier">
          <Select id="e-tier" value={tier} onChange={(e) => setTier(e.target.value as AdminVoice["tier"])}>
            <Options labels={tierLabels} />
          </Select>
        </Field>
        <Field label="Ordem" htmlFor="e-order">
          <Input id="e-order" type="number" required min={0} max={10000} value={order} onChange={(e) => setOrder(e.target.value)} />
        </Field>
      </div>
      <FormError>{save.error?.message}</FormError>
      <Button type="submit" className="w-full" loading={save.isPending} disabled={!name.trim()}>
        Salvar
      </Button>
    </form>
  );
}
