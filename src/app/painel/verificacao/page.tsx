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
import { isApiError } from "@/lib/api/client";
import { wallet } from "@/lib/api/endpoints";
import { qk, usePlatformInfo, useVerification } from "@/lib/api/queries";
import type { VerificationResponse } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";

/** Codes the provider sends today. Any other one gets the generic text. */
const failureReasons: Record<string, string> = {
  "liveness-failed": "Não conseguimos confirmar que era você na câmera. Tente em um lugar claro, sem óculos nem boné.",
  "document-irregular": "O documento não pôde ser aceito.",
};

export default function VerificationPage() {
  return (
    <RequireRecipient>
      <PageTitle title="Verificação de identidade">
        Necessária uma vez, antes do primeiro saque. Para receber doações, sua página já funciona sem ela.
      </PageTitle>
      <Verification />
    </RequireRecipient>
  );
}

function Verification() {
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

  if (!v) return error ? <FormError>{error.message}</FormError> : <Skeleton className="h-60 rounded-2xl" />;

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
          {start.error.message}
          {isApiError(start.error, "too-many-verification-attempts") &&
            start.error.problem.availableAt &&
            ` Nova tentativa a partir de ${formatDateTime(start.error.problem.availableAt)}.`}
        </FormError>
      )}
    </div>
  );
}

function StatusCard({ v, startButton, onContinue }: { v: VerificationResponse; startButton: (label: string) => ReactNode; onContinue: () => void }) {
  const reason = v.latest?.failureReason;
  const reasonText = reason ? (failureReasons[reason] ?? "A verificação não foi concluída.") : null;

  if (v.recipientStatus === "VERIFIED") {
    return (
      <Notice icon={<BadgeCheck className="size-5" />} title="Identidade verificada">
        Está tudo certo: você já pode sacar.
        <LinkButton href="/painel/saques" className="mt-5 flex w-fit">
          Ir para saques
        </LinkButton>
      </Notice>
    );
  }
  if (v.recipientStatus === "SUSPENDED" || v.recipientStatus === "REJECTED") {
    return (
      <Notice icon={<ShieldAlert className="size-5" />} title={v.recipientStatus === "REJECTED" ? "Verificação reprovada" : "Conta suspensa"}>
        {v.recipientStatus === "REJECTED" && reasonText && `${reasonText} `}
        Não é possível tentar de novo por aqui. Fale com o suporte.
      </Notice>
    );
  }

  const limit = !v.canStart && v.nextAttemptAt && <p className="mt-4 text-amber-200">Você já usou as tentativas de hoje. Tente de novo a partir de {formatDateTime(v.nextAttemptAt)}.</p>;

  switch (v.latest?.status) {
    case "PENDING":
      return (
        <Notice icon={<Clock className="size-5" />} title="Verificação em andamento">
          Termine até {formatDateTime(v.latest.expiresAt)}. Se já terminou, o resultado aparece aqui sozinho.
          <Button className="mt-5 flex" onClick={onContinue}>
            Continuar verificação
          </Button>
        </Notice>
      );
    case "RETRY":
    case "EXPIRED":
      return (
        <Notice icon={<RotateCcw className="size-5" />} title={v.latest.status === "RETRY" ? "Precisamos tentar de novo" : "O prazo da verificação acabou"}>
          {v.latest.status === "RETRY" ? reasonText : "A verificação não foi concluída a tempo."}
          {limit}
          <div className="mt-5">{startButton("Tentar de novo")}</div>
        </Notice>
      );
    default:
      return (
        <Notice icon={<ScanFace className="size-5" />} title="Verifique sua identidade">
          Tenha em mãos um documento com foto. Leva poucos minutos e é feita na página do nosso parceiro de verificação.
          {limit}
          <div className="mt-5">{startButton("Verificar identidade")}</div>
          <p className="mt-4 text-xs text-ink-400">Até {v.maxAttemptsPerDay} tentativas a cada 24 horas.</p>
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
