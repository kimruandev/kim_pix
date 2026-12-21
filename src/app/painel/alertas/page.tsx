"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MicOff, Pause, Play, RotateCcw, SkipForward, Trash2, Volume2, VolumeX } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { PageTitle } from "@/components/dashboard/page-title";
import { RequireRecipient } from "@/components/dashboard/require-recipient";
import { Button, LinkButton } from "@/components/ui/button";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { isApiError } from "@/lib/api/client";
import { alerts, ALERTS_STREAM } from "@/lib/api/endpoints";
import { openEventStream } from "@/lib/api/event-stream";
import { qk } from "@/lib/api/queries";
import type { AlertQueueState, AlertView } from "@/lib/api/types";
import { formatBRL, formatDateTime } from "@/lib/format";

export default function AlertsPage() {
  return (
    <RequireRecipient>
      <Queue />
    </RequireRecipient>
  );
}

function Queue() {
  const qc = useQueryClient();
  const [connected, setConnected] = useState(true);
  const [clearing, setClearing] = useState(false);
  const state = useQuery({ queryKey: qk.alerts, queryFn: alerts.state });

  useEffect(
    () =>
      openEventStream(
        ALERTS_STREAM,
        { queue: (data) => qc.setQueryData(qk.alerts, JSON.parse(data) as AlertQueueState) },
        (ok) => {
          setConnected(ok);
          // EventSource hides the HTTP status: a normal request tells whether the session is over.
          if (!ok) qc.invalidateQueries({ queryKey: qk.alerts });
        },
      ),
    [qc],
  );

  const act = useMutation({
    mutationFn: (action: () => Promise<AlertQueueState>) => action(),
    onSuccess: (s) => qc.setQueryData(qk.alerts, s),
    onError: (e) => {
      toast.error(isApiError(e, "overlay-offline") ? "Nenhum overlay conectado: abra o overlay no OBS e tente de novo." : e.message);
      qc.invalidateQueries({ queryKey: qk.alerts });
    },
  });

  const s = state.data;
  if (!s) return state.isError ? <FormError>{state.error.message}</FormError> : <Skeleton className="h-96 rounded-2xl" />;

  const skip = (a: AlertView) => (
    <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate(() => alerts.skip(a.id))}>
      <SkipForward className="size-3.5" /> Pular
    </Button>
  );

  return (
    <>
      <PageTitle title="Fila de alertas" action={s.live ? <Badge tone="brand">Overlay conectado</Badge> : <Badge tone="warn">Overlay desconectado</Badge>}>
        Controle o que aparece na live, em tempo real.
      </PageTitle>

      {!connected && (
        <p role="status" className="mb-6 rounded-xl border border-amber-400/25 bg-amber-400/8 px-4 py-3 text-sm text-amber-200">
          Sem conexão em tempo real. Tentando de novo…
        </p>
      )}
      {!s.live && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-ink-300">Doações pagas sem o overlay aberto não aparecem na live. Você pode reexibi-las depois.</p>
          <LinkButton href="/painel/overlay" size="sm" variant="outline">
            Configurar overlay
          </LinkButton>
        </Card>
      )}

      <div className="mb-4 flex flex-wrap gap-3">
        <Button variant={s.paused ? "primary" : "secondary"} disabled={act.isPending} onClick={() => act.mutate(s.paused ? alerts.resume : alerts.pause)}>
          {s.paused ? <Play className="size-4" /> : <Pause className="size-4" />}
          {s.paused ? "Retomar fila" : "Pausar fila"}
        </Button>
        <Button variant="secondary" disabled={act.isPending} onClick={() => act.mutate(s.voiceMuted ? alerts.unmuteVoice : alerts.muteVoice)}>
          {s.voiceMuted ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          {s.voiceMuted ? "Ligar voz" : "Silenciar voz"}
        </Button>
        <Button variant="danger" disabled={act.isPending || s.queued.length === 0} onClick={() => setClearing(true)}>
          <Trash2 className="size-4" /> Limpar fila
        </Button>
      </div>
      <div className="mb-6 space-y-1 text-sm text-ink-400">
        {s.paused && <p>Fila pausada: os alertas acumulam e tocam quando você retomar.</p>}
        <p>
          {s.voiceMuted
            ? "Voz silenciada: os alertas continuam aparecendo, só com texto."
            : "Silenciar interrompe a leitura na hora. Os alertas continuam aparecendo, só com texto."}
        </p>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Na tela agora" />
          {s.showing ? (
            <ul>
              <Row a={s.showing}>{skip(s.showing)}</Row>
            </ul>
          ) : (
            <Empty>Nenhum alerta na tela.</Empty>
          )}
        </Card>

        <Card>
          <CardHeader title={`Na fila (${s.queued.length})`} />
          {s.queued.length ? (
            <ul className="divide-y divide-white/6">
              {s.queued.map((a) => (
                <Row key={a.id} a={a}>
                  {skip(a)}
                </Row>
              ))}
            </ul>
          ) : (
            <Empty>A fila está vazia.</Empty>
          )}
        </Card>

        <Card>
          <CardHeader title="Recentes" description="Os últimos que saíram da fila." />
          {s.recent.length ? (
            <ul className="divide-y divide-white/6">
              {s.recent.map((a) => (
                <Row key={a.id} a={a} showStatus>
                  {a.canReplay && (
                    <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate(() => alerts.replay(a.id))}>
                      <RotateCcw className="size-3.5" /> {a.voiceFailed ? "Tentar de novo" : "Reexibir"}
                    </Button>
                  )}
                </Row>
              ))}
            </ul>
          ) : (
            <Empty>Nada por aqui ainda.</Empty>
          )}
        </Card>
      </div>

      <Modal
        open={clearing}
        onClose={() => setClearing(false)}
        title="Limpar a fila?"
        description="Os alertas que estão esperando saem da fila sem aparecer. As doações continuam no seu saldo."
      >
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setClearing(false)}>
            Cancelar
          </Button>
          <Button variant="danger" loading={act.isPending} onClick={() => act.mutate(alerts.clear, { onSettled: () => setClearing(false) })}>
            Limpar
          </Button>
        </div>
      </Modal>
    </>
  );
}

const kindLabels: Partial<Record<AlertView["kind"], string>> = { REPLAY: "reexibido", TEST: "teste" };
const statusLabels: Partial<Record<AlertView["status"], string>> = { SHOWN: "exibido", SKIPPED: "pulado", NOT_LIVE: "overlay fechado" };

function Row({ a, showStatus, children }: { a: AlertView; showStatus?: boolean; children?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <strong className="break-all text-white">{a.donorName}</strong>
          <span className="font-semibold text-brand-300">{formatBRL(a.amount)}</span>
          {kindLabels[a.kind] && <Badge>{kindLabels[a.kind]}</Badge>}
          {showStatus && statusLabels[a.status] && <Badge>{statusLabels[a.status]}</Badge>}
          {a.voiceFailed && (
            <Badge tone="warn">
              <MicOff className="size-3" /> voz falhou
            </Badge>
          )}
        </p>
        {a.message && <p className="mt-1 text-sm break-words text-ink-300">{a.message}</p>}
        <p className="mt-1 text-xs text-ink-400">{formatDateTime(a.queuedAt)}</p>
      </div>
      {children}
    </li>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="text-sm text-ink-400">{children}</p>;
