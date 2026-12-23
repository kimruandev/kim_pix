"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CirclePlay, Mic, MicOff, Pause, Play, RotateCcw, SkipForward, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { PageTitle } from "@/components/dashboard/page-title";
import { RequireRecipient } from "@/components/dashboard/require-recipient";
import { Button, LinkButton } from "@/components/ui/button";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { errorText, isApiError } from "@/lib/api/client";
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
      // Someone else decided, the time ran out, or the alert ended by itself: the fresh queue already tells it.
      if (!isApiError(e, "alert-not-awaiting-approval") && !isApiError(e, "alert-not-skippable")) toast.error(errorText(e));
      qc.invalidateQueries({ queryKey: qk.alerts });
    },
  });

  const s = state.data;
  if (!s) return state.isError ? <FormError>{errorText(state.error)}</FormError> : <Skeleton className="h-96 rounded-2xl" />;

  const awaiting = s.awaitingApproval;
  const skip = (a: AlertView) => canSkip(a) && (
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
        <Button
          variant="secondary"
          title={t("painel.alertas.pular-doacao-explicacao")}
          disabled={act.isPending || !s.showing || !canSkip(s.showing)}
          onClick={() => s.showing && act.mutate(() => alerts.skip(s.showing!.id))}
        >
          <SkipForward className="size-4" />{" "}{t("painel.alertas.pular-doacao")}
        </Button>
        <Button variant="danger" disabled={act.isPending || (s.queued.length === 0 && awaiting.length === 0)} onClick={() => setClearing(true)}>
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
        {awaiting.length > 0 && (
          <Card className="border-amber-400/40">
            <CardHeader
              icon={<Mic className="size-5" />}
              title={t("painel.alertas.esperando-aprovacao", { awaitingCount: awaiting.length })}
              description={t("painel.alertas.esperando-aprovacao-explicacao")}
            />
            <ul className="divide-y divide-white/6">
              {awaiting.map((a) => (
                <Row key={a.id} a={a}>
                  <div className="flex flex-wrap gap-2">
                    {a.canApprove && (
                      <Button size="sm" disabled={act.isPending} onClick={() => act.mutate(() => alerts.approve(a.id))}>
                        <Check className="size-3.5" />{" "}{t("painel.alertas.aprovar-audio")}
                      </Button>
                    )}
                    {a.canReject && (
                      <Button size="sm" variant="danger" disabled={act.isPending} title={t("painel.alertas.recusar-audio-explicacao")} onClick={() => act.mutate(() => alerts.reject(a.id))}>
                        <X className="size-3.5" />{" "}{t("painel.alertas.recusar-audio")}
                      </Button>
                    )}
                    {skip(a)}
                  </div>
                </Row>
              ))}
            </ul>
            <p className="mt-4 text-xs text-ink-400">
              {t("painel.alertas.recusar-audio")}: {t("painel.alertas.recusar-audio-explicacao")}
            </p>
          </Card>
        )}
        <Card>
          <CardHeader title={t("painel.alertas.na-tela-agora")} />
          {s.showing ? (
            <ul>
              <Row a={s.showing} />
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

/** The backend's rule. A backend that does not send it yet still accepts the skip, and refuses it when it can't. */
const canSkip = (a: AlertView) => a.canSkip !== false;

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
          {a.hasRecordedAudio && (
            <Badge tone="volt">
              <Mic className="size-3" />{" "}{t("painel.alertas.audio-gravado")}
            </Badge>
          )}
          {a.voiceFailed && (
            <Badge tone="warn">
              <MicOff className="size-3" />{" "}{t("painel.alertas.voz-falhou")}
            </Badge>
          )}
        </p>
        {a.message && <p className="mt-1 text-sm break-words text-ink-300">{a.message}</p>}
        {a.youtube && (
          <p className="mt-1 flex items-start gap-1.5 text-sm break-words text-ink-300">
            <CirclePlay className="mt-0.5 size-4 shrink-0 text-brand-300" />{" "}{t("painel.alertas.video-do-youtube", { videoTitle: a.youtube.title })}
          </p>
        )}
        {a.hasRecordedAudio && <RecordedAudio id={a.id} />}
        <p className="mt-1 text-xs text-ink-400">
          {formatDateTime(a.queuedAt)}
          {a.approvalDeadlineAt && <span className="ml-2 font-semibold text-amber-200">{t("painel.alertas.aprovar-ate", { approvalDeadline: formatDateTime(a.approvalDeadlineAt) })}</span>}
        </p>
      </div>
      {children}
    </li>
  );
}

function RecordedAudio({ id }: { id: string }) {
  const t = useT();
  const [failed, setFailed] = useState(false);
  return failed ? (
    <p role="alert" className="mt-2 text-xs text-red-300">
      {t("painel.alertas.audio-nao-carregou")}
    </p>
  ) : (
    <audio controls preload="none" src={alerts.audioUrl(id)} aria-label={t("painel.alertas.ouvir-audio")} onError={() => setFailed(true)} className="mt-2 h-10 w-full max-w-sm" />
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="text-sm text-ink-400">{children}</p>;
