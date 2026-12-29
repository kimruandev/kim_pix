"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BellRing, KeyRound, MonitorPlay, Target, Timer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppearanceCard } from "@/components/dashboard/appearance-card";
import { PageTitle } from "@/components/dashboard/page-title";
import { RequireRecipient } from "@/components/dashboard/require-recipient";
import { Button, LinkButton } from "@/components/ui/button";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { Field, FormError, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { errorText } from "@/lib/api/client";
import { overlay } from "@/lib/api/endpoints";
import { qk, useOverlay } from "@/lib/api/queries";
import type { OverlayResponse, OverlaySecretResponse } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";
import { useFormRules, useT } from "@/lib/texts/provider";

export default function OverlayPage() {
  return (
    <RequireRecipient>
      <Content />
    </RequireRecipient>
  );
}

function Content() {
  const t = useT();
  const { data: o, error } = useOverlay();
  /** The backend only shows the URLs once, when they are made. */
  const [secret, setSecret] = useState<OverlaySecretResponse | null>(null);
  const test = useMutation({
    mutationFn: overlay.testAlert,
    onSuccess: () => toast.success(t("painel.overlay.alerta-de-teste-na-fila")),
    onError: (e) => toast.error(errorText(e)),
  });

  if (!o) return error ? <FormError>{errorText(error)}</FormError> : <Skeleton className="h-96 rounded-2xl" />;

  return (
    <>
      <PageTitle title={t("painel.overlay.overlay-da-live")} action={o.live ? <Badge tone="brand">{t("painel.overlay.conectado")}</Badge> : <Badge>{t("painel.overlay.desconectado")}</Badge>}>
        {t("painel.overlay.a-pagina-transparente-que-mostra-os")}
      </PageTitle>
      <div className="space-y-6">
        <SecretCard o={o} url={secret?.overlayUrl} onSecret={setSecret} />
        <GoalBarCard o={o} url={secret?.goalUrl} />
        <Card>
          <CardHeader
            icon={<BellRing className="size-5" />}
            title={t("painel.overlay.alerta-de-teste")}
            description={
              o.live ? t("painel.overlay.o-overlay-esta-conectado-agora") : o.lastSeenAt ? t("painel.overlay.so-funciona-com-o-overlay-aberto", { lastSeenAt: formatDateTime(o.lastSeenAt) }) : t("painel.overlay.so-funciona-com-o-overlay-aberto-nunca")
            }
          />
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => test.mutate()} loading={test.isPending}>
              {t("painel.overlay.enviar-alerta-de-teste")}
            </Button>
            <LinkButton href="/painel/alertas" variant="outline">
              {t("painel.overlay.abrir-fila-de-alertas")}
            </LinkButton>
          </div>
          <p className="mt-4 text-xs text-ink-400">{t("painel.overlay.so-viram-alerta-as-doacoes-pagas")}</p>
        </Card>
        {/* Missing only while the backend is older than the site. */}
        {o.appearance && <AppearanceCard key={JSON.stringify([o.appearance, o.defaultAppearance])} o={o} />}
        <DurationCard key={`${o.alertDurationSeconds}-${o.defaultAlertDuration}`} o={o} />
      </div>
    </>
  );
}

function SecretCard({ o, url, onSecret }: { o: OverlayResponse; url?: string; onSecret: (s: OverlaySecretResponse) => void }) {
  const t = useT();
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const generate = useMutation({
    mutationFn: overlay.newSecret,
    onSuccess: (s) => {
      onSecret(s);
      setConfirm(false);
      qc.invalidateQueries({ queryKey: qk.overlay });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const path = url && overlayPath(url);

  return (
    <Card>
      <CardHeader
        icon={<KeyRound className="size-5" />}
        title={t("painel.overlay.url-do-overlay")}
        description={
          o.configured
            ? t("painel.overlay.gerada-em-por-seguranca-ela-so", { secretCreatedAt: formatDateTime(o.secretCreatedAt) })
            : t("painel.overlay.gere-a-url-e-cole-no")
        }
      />
      {url && (
        <div className="mb-5 rounded-2xl border border-brand-400/30 bg-brand-400/5 p-4">
          <SecretUrl key={url} url={url} />
          <ol className="mt-4 list-inside list-decimal space-y-1 text-sm text-ink-300">
            <li>{t("painel.overlay.no-obs-em-fontes-clique-em")}</li>
            <li>{t("painel.overlay.cole-a-url-e-use-largura", { width: o.recommendedWidth, height: o.recommendedHeight })}</li>
            <li>{t("painel.overlay.posicione-na-cena-e-envie-um")}</li>
          </ol>
        </div>
      )}
      <Button variant={o.configured ? "outline" : "primary"} loading={generate.isPending} onClick={() => (o.configured ? setConfirm(true) : generate.mutate())}>
        {o.configured ? t("painel.overlay.gerar-outra-url") : t("painel.overlay.gerar-url-do-overlay")}
      </Button>
      {path && (
        <div className="mt-6">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
            <MonitorPlay className="size-4 text-brand-300" />{" "}{t("painel.overlay.previa")}
          </p>
          <iframe
            src={`${path}?preview=1`}
            title={t("painel.overlay.previa-do-overlay")}
            allow="autoplay"
            style={{ colorScheme: "normal" }}
            className="aspect-video w-full rounded-2xl border border-white/10 bg-ink-950"
          />
          <p className="mt-2 text-xs text-ink-400">{t("painel.overlay.enquanto-a-previa-esta-aberta-ela")}</p>
        </div>
      )}
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("painel.overlay.gerar-outra-url-2")}
        description={t("painel.overlay.a-url-atual-para-de-funcionar")}
      >
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            {t("painel.overlay.cancelar")}
          </Button>
          <Button variant="danger" loading={generate.isPending} onClick={() => generate.mutate()}>
            {t("painel.overlay.trocar-a-url")}
          </Button>
        </div>
      </Modal>
    </Card>
  );
}

/** The active goal as another browser source. Its URL is the overlay's one with an ending, so it holds the same secret. */
function GoalBarCard({ o, url }: { o: OverlayResponse; url?: string }) {
  const t = useT();
  return (
    <Card>
      <CardHeader icon={<Target className="size-5" />} title={t("painel.overlay.barra-da-meta")} description={t("painel.overlay.barra-da-meta-explicacao")} />
      {url && (
        <div className="mb-5 rounded-2xl border border-brand-400/30 bg-brand-400/5 p-4">
          <p className="mb-2 text-sm font-semibold text-white">{t("painel.overlay.url-da-barra-da-meta")}</p>
          <SecretUrl key={url} url={url} />
          <p className="mt-4 text-sm text-ink-300">{t("painel.overlay.cole-a-url-e-use-largura", { width: o.goalRecommendedWidth, height: o.goalRecommendedHeight })}</p>
        </div>
      )}
      <ul className="list-inside list-disc space-y-1 text-sm text-ink-300">
        {!url && <li>{t("painel.overlay.barra-da-meta-mesma-url")}</li>}
        <li>{t("painel.overlay.barra-da-meta-sem-meta")}</li>
        <li>{t("painel.overlay.barra-da-meta-nao-conta")}</li>
      </ul>
      <LinkButton href="/painel/metas" variant="outline" className="mt-5">
        {t("painel.metas.titulo")}
      </LinkButton>
    </Card>
  );
}

function SecretUrl({ url }: { url: string }) {
  const t = useT();
  /** Only when the browser refuses to copy: then the creator has to select the text. */
  const [revealed, setRevealed] = useState(false);
  return (
    <>
      <p className="font-mono text-sm break-all text-white">{revealed ? url : hideSecret(url)}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <CopyButton text={url} size="sm" onCopyFailed={() => setRevealed(true)}>
          {t("painel.overlay.copiar-url")}
        </CopyButton>
        <p className="text-xs text-amber-200">{t("painel.overlay.copie-agora-ela-nao-aparece-de")}</p>
      </div>
    </>
  );
}

/** Whoever has the secret controls the overlay, and this screen may be on the live. */
function hideSecret(url: string) {
  const hidden = url.replace(/(\/overlay\/)[^/?#]+/, "$1***");
  return hidden === url ? "***" : hidden;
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
  const t = useT();
  const { min = 0, max = Infinity } = useFormRules().alertDurationSeconds;
  const qc = useQueryClient();
  const [value, setValue] = useState(String(o.alertDurationSeconds));
  const save = useMutation({
    mutationFn: (seconds: number | null) => overlay.setDuration(seconds),
    onSuccess: (data) => {
      qc.setQueryData(qk.overlay, data);
      toast.success(t("painel.overlay.duracao-salva"));
    },
  });
  const seconds = Number(value);
  const invalid = !Number.isInteger(seconds) || seconds < min || seconds > max;

  return (
    <Card>
      <CardHeader
        icon={<Timer className="size-5" />}
        title={t("painel.overlay.duracao-do-alerta")}
        description={t("painel.overlay.vale-para-os-proximos-alertas-com")}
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
          label={t("painel.overlay.segundos")}
          error={invalid ? t("painel.overlay.de-a-segundos", { min, max }) : undefined}
          hint={o.defaultAlertDuration ? t("painel.overlay.usando-o-padrao-da-plataforma") : undefined}
        >
          <div className="flex flex-wrap items-center gap-3">
            <Input
              id="duration"
              type="number"
              className="w-28"
              min={min}
              max={max}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={invalid}
            />
            <Button type="submit" disabled={invalid || seconds === o.alertDurationSeconds} loading={save.isPending}>
              {t("painel.overlay.salvar")}
            </Button>
            {!o.defaultAlertDuration && (
              <Button type="button" variant="ghost" disabled={save.isPending} onClick={() => save.mutate(null)}>
                {t("painel.overlay.voltar-ao-padrao-s", { platformAlertDurationSeconds: o.platformAlertDurationSeconds })}
              </Button>
            )}
          </div>
        </Field>
      </form>
      {save.error && (
        <div className="mt-4">
          <FormError>{errorText(save.error)}</FormError>
        </div>
      )}
    </Card>
  );
}
