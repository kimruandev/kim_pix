"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Clock, RotateCcw, ScanFace, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { PageTitle } from "@/components/dashboard/page-title";
import { RequireRecipient } from "@/components/dashboard/require-recipient";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader, Skeleton } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { errorText, isApiError } from "@/lib/api/client";
import { wallet } from "@/lib/api/endpoints";
import { qk, usePlatformInfo, useVerification } from "@/lib/api/queries";
import type { VerificationResponse } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";
import { useT } from "@/lib/texts/provider";

/** Fixed in the backend, which does not publish it yet. */
const ATTEMPT_WINDOW_HOURS = 24;

export default function VerificationPage() {
  const t = useT();
  return (
    <RequireRecipient>
      <PageTitle title={t("painel.verificacao.verificacao-de-identidade")}>
        {t("painel.verificacao.necessaria-uma-vez-antes-do-primeiro")}
      </PageTitle>
      <Verification />
    </RequireRecipient>
  );
}

function Verification() {
  const t = useT();
  const qc = useQueryClient();
  const router = useRouter();
  const { data: info } = usePlatformInfo();
  const { data: v, error } = useVerification(5000);
  const status = v?.recipientStatus;

  // The approval changes the badge on the profile and what blocks a payout.
  useEffect(() => {
    if (status) qc.invalidateQueries({ queryKey: qk.recipient, exact: true });
    if (status) qc.invalidateQueries({ queryKey: qk.payouts });
  }, [status, qc]);

  /** The provider's page is outside this site, except for the simulated one. */
  function openProvider(url: string | null | undefined) {
    if (!url) return;
    const target = new URL(url, window.location.origin);
    if (info?.testMode && target.pathname === "/dev/kyc") router.push(target.pathname + target.search);
    else if (target.protocol === "https:" || target.protocol === "http:") window.location.assign(target.href);
  }

  const start = useMutation({
    mutationFn: wallet.startVerification,
    onSuccess: (data) => {
      qc.setQueryData(qk.verification, data);
      openProvider(data.latest?.verificationUrl);
    },
    onError: () => qc.invalidateQueries({ queryKey: qk.verification }),
  });

  if (!v) return error ? <FormError>{errorText(error)}</FormError> : <Skeleton className="h-60 rounded-2xl" />;

  return (
    <div className="space-y-4">
      <StatusCard
        v={v}
        startButton={(label) =>
          v.canStart && (
            <Button onClick={() => start.mutate()} loading={start.isPending}>
              {label}
            </Button>
          )
        }
        onContinue={() => openProvider(v.latest?.verificationUrl)}
      />
      {start.error && (
        <FormError>
          {errorText(start.error)}
          {isApiError(start.error, "too-many-verification-attempts") &&
            start.error.problem.availableAt &&
            t("painel.verificacao.nova-tentativa-a-partir-de", { availableAt: formatDateTime(start.error.problem.availableAt) })}
        </FormError>
      )}
    </div>
  );
}

function StatusCard({ v, startButton, onContinue }: { v: VerificationResponse; startButton: (label: string) => ReactNode; onContinue: () => void }) {
  const t = useT();
  const reason = v.latest?.failureReason;
  const reasonText = reason ? t.code("VerificationFailureReason", reason) : null;

  if (v.recipientStatus === "VERIFIED") {
    return (
      <Notice icon={<BadgeCheck className="size-5" />} title={t("painel.verificacao.identidade-verificada")}>
        {t("painel.verificacao.esta-tudo-certo-voce-ja-pode")}
        <LinkButton href="/painel/saques" className="mt-5 flex w-fit">
          {t("painel.verificacao.ir-para-saques")}
        </LinkButton>
      </Notice>
    );
  }
  if (v.recipientStatus === "SUSPENDED" || v.recipientStatus === "REJECTED") {
    return (
      <Notice icon={<ShieldAlert className="size-5" />} title={v.recipientStatus === "REJECTED" ? t("painel.verificacao.verificacao-reprovada") : t("painel.verificacao.conta-suspensa")}>
        {v.recipientStatus === "REJECTED" && reasonText && `${reasonText} `}
        {t("painel.verificacao.nao-e-possivel-tentar-de-novo")}
      </Notice>
    );
  }

  const limit = !v.canStart && v.nextAttemptAt && <p className="mt-4 text-amber-200">{t("painel.verificacao.voce-ja-usou-as-tentativas-de", { nextAttemptAt: formatDateTime(v.nextAttemptAt) })}</p>;

  switch (v.latest?.status) {
    case "PENDING":
      return (
        <Notice icon={<Clock className="size-5" />} title={t("painel.verificacao.verificacao-em-andamento")}>
          {t("painel.verificacao.termine-ate-se-ja-terminou-o", { expiresAt: formatDateTime(v.latest.expiresAt) })}
          <Button className="mt-5 flex" onClick={onContinue}>
            {t("painel.verificacao.continuar-verificacao")}
          </Button>
        </Notice>
      );
    case "RETRY":
    case "EXPIRED":
      return (
        <Notice icon={<RotateCcw className="size-5" />} title={v.latest.status === "RETRY" ? t("painel.verificacao.precisamos-tentar-de-novo") : t("painel.verificacao.o-prazo-da-verificacao-acabou")}>
          {v.latest.status === "RETRY" ? reasonText : t("painel.verificacao.a-verificacao-nao-foi-concluida-a")}
          {limit}
          <div className="mt-5">{startButton(t("painel.verificacao.tentar-de-novo"))}</div>
        </Notice>
      );
    default:
      return (
        <Notice icon={<ScanFace className="size-5" />} title={t("painel.verificacao.verifique-sua-identidade")}>
          {t("painel.verificacao.tenha-em-maos-um-documento-com")}
          {limit}
          <div className="mt-5">{startButton(t("painel.verificacao.verificar-identidade"))}</div>
          <p className="mt-4 text-xs text-ink-400">{t("painel.verificacao.ate-tentativas", { maxAttemptsPerDay: v.maxAttemptsPerDay, attemptWindowHours: ATTEMPT_WINDOW_HOURS })}</p>
        </Notice>
      );
  }
}

function Notice({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader icon={icon} title={title} />
      <div className="text-sm text-ink-300">{children}</div>
    </Card>
  );
}
