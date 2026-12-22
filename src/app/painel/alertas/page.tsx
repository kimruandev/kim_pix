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
import { errorText } from "@/lib/api/client";
import { alerts, ALERTS_STREAM } from "@/lib/api/endpoints";
import { openEventStream } from "@/lib/api/event-stream";
import { qk } from "@/lib/api/queries";
import type { AlertQueueState, AlertView } from "@/lib/api/types";
import { formatBRL, formatDateTime } from "@/lib/format";
import { useT } from "@/lib/texts/provider";

export default function AlertsPage() {
  return (
    <RequireRecipient>
      <Queue />
    </RequireRecipient>
  );
}

function Queue() {
  const t = useT();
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
      toast.error(errorText(e));
      qc.invalidateQueries({ queryKey: qk.alerts });
    },
  });

  const s = state.data;
  if (!s) return state.isError ? <FormError>{errorText(state.error)}</FormError> : <Skeleton className="h-96 rounded-2xl" />;

  const skip = (a: AlertView) => (
    <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate(() => alerts.skip(a.id))}>
      <SkipForward className="size-3.5" />{" "}{t("painel.alertas.pular")}
    </Button>
  );

  return (
    <>
      <PageTitle title={t("painel.alertas.fila-de-alertas")} action={s.live ? <Badge tone="brand">{t("painel.alertas.overlay-conectado")}</Badge> : <Badge tone="warn">{t("painel.alertas.overlay-desconectado")}</Badge>}>
        {t("painel.alertas.controle-o-que-aparece-na-live")}
      </PageTitle>

      {!connected && (
        <p role="status" className="mb-6 rounded-xl border border-amber-400/25 bg-amber-400/8 px-4 py-3 text-sm text-amber-200">
          {t("painel.alertas.sem-conexao-em-tempo-real-tentando")}
        </p>
      )}
      {!s.live && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-ink-300">{t("painel.alertas.doacoes-pagas-sem-o-overlay-aberto")}</p>
          <LinkButton href="/painel/overlay" size="sm" variant="outline">
            {t("painel.alertas.configurar-overlay")}
          </LinkButton>
        </Card>
      )}

      <div className="mb-4 flex flex-wrap gap-3">
        <Button variant={s.paused ? "primary" : "secondary"} disabled={act.isPending} onClick={() => act.mutate(s.paused ? alerts.resume : alerts.pause)}>
          {s.paused ? <Play className="size-4" /> : <Pause className="size-4" />}
          {s.paused ? t("painel.alertas.retomar-fila") : t("painel.alertas.pausar-fila")}
        </Button>
        <Button variant="secondary" disabled={act.isPending} onClick={() => act.mutate(s.voiceMuted ? alerts.unmuteVoice : alerts.muteVoice)}>
          {s.voiceMuted ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          {s.voiceMuted ? t("painel.alertas.ligar-voz") : t("painel.alertas.silenciar-voz")}
        </Button>
        <Button variant="danger" disabled={act.isPending || s.queued.length === 0} onClick={() => setClearing(true)}>
          <Trash2 className="size-4" />{" "}{t("painel.alertas.limpar-fila")}
        </Button>
      </div>
      <div className="mb-6 space-y-1 text-sm text-ink-400">
        {s.paused && <p>{t("painel.alertas.fila-pausada-os-alertas-acumulam-e")}</p>}
        <p>
          {s.voiceMuted
            ? t("painel.alertas.voz-silenciada-os-alertas-continuam-aparecendo")
            : t("painel.alertas.silenciar-interrompe-a-leitura-na-hora")}
        </p>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader title={t("painel.alertas.na-tela-agora")} />
          {s.showing ? (
            <ul>
              <Row a={s.showing}>{skip(s.showing)}</Row>
            </ul>
          ) : (
            <Empty>{t("painel.alertas.nenhum-alerta-na-tela")}</Empty>
          )}
        </Card>

        <Card>
          <CardHeader title={t("painel.alertas.na-fila", { queuedCount: s.queued.length })} />
          {s.queued.length ? (
            <ul className="divide-y divide-white/6">
              {s.queued.map((a) => (
                <Row key={a.id} a={a}>
                  {skip(a)}
                </Row>
              ))}
            </ul>
          ) : (
            <Empty>{t("painel.alertas.a-fila-esta-vazia")}</Empty>
          )}
        </Card>

        <Card>
          <CardHeader title={t("painel.alertas.recentes")} description={t("painel.alertas.os-ultimos-que-sairam-da-fila")} />
          {s.recent.length ? (
            <ul className="divide-y divide-white/6">
              {s.recent.map((a) => (
                <Row key={a.id} a={a} showStatus>
                  {a.canReplay && (
                    <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate(() => alerts.replay(a.id))}>
                      <RotateCcw className="size-3.5" /> {a.voiceFailed ? t("painel.alertas.tentar-de-novo") : t("painel.alertas.reexibir")}
                    </Button>
                  )}
                </Row>
              ))}
            </ul>
          ) : (
            <Empty>{t("painel.alertas.nada-por-aqui-ainda")}</Empty>
          )}
        </Card>
      </div>

      <Modal
        open={clearing}
        onClose={() => setClearing(false)}
        title={t("painel.alertas.limpar-a-fila")}
        description={t("painel.alertas.os-alertas-que-estao-esperando-saem")}
      >
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setClearing(false)}>
            {t("painel.alertas.cancelar")}
          </Button>
          <Button variant="danger" loading={act.isPending} onClick={() => act.mutate(alerts.clear, { onSettled: () => setClearing(false) })}>
            {t("painel.alertas.limpar")}
          </Button>
        </div>
      </Modal>
    </>
  );
}

/** Only what is worth a badge: an ordinary donation, or an alert still in the queue, has none. */
const SHOWN_KINDS: AlertView["kind"][] = ["REPLAY", "TEST"];
const SHOWN_STATUSES: AlertView["status"][] = ["SHOWN", "SKIPPED", "NOT_LIVE"];

function Row({ a, showStatus, children }: { a: AlertView; showStatus?: boolean; children?: ReactNode }) {
  const t = useT();
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <strong className="break-all text-white">{a.donorName}</strong>
          <span className="font-semibold text-brand-300">{formatBRL(a.amount)}</span>
          {SHOWN_KINDS.includes(a.kind) && <Badge>{t.code("AlertKind", a.kind)}</Badge>}
          {showStatus && SHOWN_STATUSES.includes(a.status) && <Badge>{t.code("AlertStatus", a.status)}</Badge>}
          {a.voiceFailed && (
            <Badge tone="warn">
              <MicOff className="size-3" />{" "}{t("painel.alertas.voz-falhou")}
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
