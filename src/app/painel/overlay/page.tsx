"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BellRing, KeyRound, MonitorPlay, Timer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageTitle } from "@/components/dashboard/page-title";
import { RequireRecipient } from "@/components/dashboard/require-recipient";
import { Button, LinkButton } from "@/components/ui/button";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { Field, FormError, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { isApiError } from "@/lib/api/client";
import { overlay } from "@/lib/api/endpoints";
import { qk, useOverlay } from "@/lib/api/queries";
import type { OverlayResponse } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";

/** Limits from the contract (OverlayUpdate.alertDurationSeconds). */
const MIN_SECONDS = 3;
const MAX_SECONDS = 60;

export default function OverlayPage() {
  return (
    <RequireRecipient>
      <Content />
    </RequireRecipient>
  );
}

function Content() {
  const { data: o, error } = useOverlay();
  const test = useMutation({
    mutationFn: overlay.testAlert,
    onSuccess: () => toast.success("Alerta de teste na fila."),
    onError: (e) => toast.error(isApiError(e, "overlay-offline") ? "Nenhum overlay conectado: abra o overlay no OBS e tente de novo." : e.message),
  });

  if (!o) return error ? <FormError>{error.message}</FormError> : <Skeleton className="h-96 rounded-2xl" />;

  return (
    <>
      <PageTitle title="Overlay da live" action={o.live ? <Badge tone="brand">Conectado</Badge> : <Badge>Desconectado</Badge>}>
        A página transparente que mostra os alertas dentro do OBS.
      </PageTitle>
      <div className="space-y-6">
        <SecretCard o={o} />
        <Card>
          <CardHeader
            icon={<BellRing className="size-5" />}
            title="Alerta de teste"
            description={
              o.live ? "O overlay está conectado agora." : `Só funciona com o overlay aberto. Último sinal: ${o.lastSeenAt ? formatDateTime(o.lastSeenAt) : "nunca"}.`
            }
          />
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => test.mutate()} loading={test.isPending}>
              Enviar alerta de teste
            </Button>
            <LinkButton href="/painel/alertas" variant="outline">
              Abrir fila de alertas
            </LinkButton>
          </div>
          <p className="mt-4 text-xs text-ink-400">Só viram alerta as doações pagas enquanto há um overlay conectado.</p>
        </Card>
        <DurationCard key={`${o.alertDurationSeconds}-${o.defaultAlertDuration}`} o={o} />
      </div>
    </>
  );
}

function SecretCard({ o }: { o: OverlayResponse }) {
  const qc = useQueryClient();
  const [url, setUrl] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const generate = useMutation({
    mutationFn: overlay.newSecret,
    onSuccess: (s) => {
      setUrl(s.overlayUrl);
      setConfirm(false);
      qc.invalidateQueries({ queryKey: qk.overlay });
    },
    onError: (e) => toast.error(e.message),
  });
  const path = url && overlayPath(url);

  return (
    <Card>
      <CardHeader
        icon={<KeyRound className="size-5" />}
        title="URL do overlay"
        description={
          o.configured
            ? `Gerada em ${formatDateTime(o.secretCreatedAt)}. Por segurança, ela só aparece na hora em que é gerada.`
            : "Gere a URL e cole no OBS como fonte de navegador."
        }
      />
      {url && (
        <div className="mb-5 rounded-2xl border border-brand-400/30 bg-brand-400/5 p-4">
          <p className="font-mono text-sm break-all text-white">{url}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <CopyButton text={url} size="sm">
              Copiar URL
            </CopyButton>
            <p className="text-xs text-amber-200">Copie agora: ela não aparece de novo. Não mostre na live nem compartilhe.</p>
          </div>
          <ol className="mt-4 list-inside list-decimal space-y-1 text-sm text-ink-300">
            <li>No OBS, em Fontes, clique em + e escolha Navegador.</li>
            <li>Cole a URL e use largura 800 e altura 600.</li>
            <li>Posicione na cena e envie um alerta de teste.</li>
          </ol>
        </div>
      )}
      <Button variant={o.configured ? "outline" : "primary"} loading={generate.isPending} onClick={() => (o.configured ? setConfirm(true) : generate.mutate())}>
        {o.configured ? "Gerar outra URL" : "Gerar URL do overlay"}
      </Button>
      {path && (
        <div className="mt-6">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
            <MonitorPlay className="size-4 text-brand-300" /> Prévia
          </p>
          <iframe
            src={`${path}?preview=1`}
            title="Prévia do overlay"
            allow="autoplay"
            style={{ colorScheme: "normal" }}
            className="aspect-video w-full rounded-2xl border border-white/10 bg-ink-950"
          />
          <p className="mt-2 text-xs text-ink-400">Enquanto a prévia está aberta, ela conta como um overlay conectado.</p>
        </div>
      )}
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Gerar outra URL?"
        description="A URL atual para de funcionar na hora. Você vai precisar trocar o endereço no OBS."
      >
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            Cancelar
          </Button>
          <Button variant="danger" loading={generate.isPending} onClick={() => generate.mutate()}>
            Trocar a URL
          </Button>
        </div>
      </Modal>
    </Card>
  );
}

/** The overlay page on this site, whatever address the backend put in the URL. */
function overlayPath(url: string) {
  try {
    const { pathname } = new URL(url);
    return pathname.startsWith("/overlay/") ? pathname : null;
  } catch {
    return null;
  }
}

function DurationCard({ o }: { o: OverlayResponse }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(String(o.alertDurationSeconds));
  const save = useMutation({
    mutationFn: (seconds: number | null) => overlay.setDuration(seconds),
    onSuccess: (data) => {
      qc.setQueryData(qk.overlay, data);
      toast.success("Duração salva.");
    },
  });
  const seconds = Number(value);
  const invalid = !Number.isInteger(seconds) || seconds < MIN_SECONDS || seconds > MAX_SECONDS;

  return (
    <Card>
      <CardHeader
        icon={<Timer className="size-5" />}
        title="Duração do alerta"
        description="Vale para os próximos alertas. Com voz, o alerta fica na tela até a leitura terminar."
      />
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!invalid) save.mutate(seconds);
        }}
      >
        <Field
          htmlFor="duration"
          label="Segundos"
          error={invalid ? `De ${MIN_SECONDS} a ${MAX_SECONDS} segundos.` : undefined}
          hint={o.defaultAlertDuration ? "Usando o padrão da plataforma." : undefined}
        >
          <div className="flex flex-wrap items-center gap-3">
            <Input
              id="duration"
              type="number"
              className="w-28"
              min={MIN_SECONDS}
              max={MAX_SECONDS}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={invalid}
            />
            <Button type="submit" disabled={invalid || seconds === o.alertDurationSeconds} loading={save.isPending}>
              Salvar
            </Button>
            {!o.defaultAlertDuration && (
              <Button type="button" variant="ghost" disabled={save.isPending} onClick={() => save.mutate(null)}>
                Voltar ao padrão ({o.platformAlertDurationSeconds} s)
              </Button>
            )}
          </div>
        </Field>
      </form>
      {save.error && (
        <div className="mt-4">
          <FormError>{save.error.message}</FormError>
        </div>
      )}
    </Card>
  );
}
