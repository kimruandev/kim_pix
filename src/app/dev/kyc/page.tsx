"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, ScanFace } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { toast } from "sonner";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { errorText, isApiError } from "@/lib/api/client";
import { simulator } from "@/lib/api/endpoints";
import { qk, usePlatformInfo, useVerification } from "@/lib/api/queries";
import type { SimulatedKycResult } from "@/lib/api/types";
import { useT } from "@/lib/texts/provider";

const BACK = "/painel/verificacao";

/** Stands in for the identity provider's page while the backend simulates it. */
export default function SimulatedKycPage() {
  return (
    <Suspense fallback={null}>
      <SimulatedKyc />
    </Suspense>
  );
}

function SimulatedKyc() {
  const t = useT();
  const reference = useSearchParams().get("reference");
  const router = useRouter();
  const qc = useQueryClient();
  const { data: info } = usePlatformInfo();
  const verification = useVerification(2000);
  const status = verification.data?.latest?.status;

  // Approved by the autopilot, by one of the buttons or in another tab.
  useEffect(() => {
    if (status && status !== "PENDING") router.replace(BACK);
  }, [status, router]);

  const complete = useMutation({
    mutationFn: (result: SimulatedKycResult) => simulator.completeKyc(reference!, result),
    onSuccess: () => router.replace(BACK),
    onError: (e) => {
      if (!isApiError(e, "verification-already-completed")) return;
      toast.info(e.message);
      router.replace(BACK);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.verification }),
  });

  if (!reference) return <FormError>{t("dev.kyc.falta-a-referencia-da-verificacao-no")}</FormError>;

  const option = (result: SimulatedKycResult, label: string, variant: "primary" | "secondary" | "danger") => (
    <Button variant={variant} loading={complete.isPending && complete.variables === result} disabled={complete.isPending} onClick={() => complete.mutate(result)}>
      {label}
    </Button>
  );

  return (
    <Card>
      <CardHeader icon={<ScanFace className="size-5" />} title={t("dev.kyc.verificacao-simulada")} description={t("dev.kyc.aqui-ficaria-a-pagina-do-parceiro")} />
      {info?.autopilotDelaySeconds != null && (
        <p className="mb-5 flex items-center gap-2 text-sm text-amber-200">
          <Loader2 className="size-4 animate-spin" />{" "}{t("dev.kyc.aprovacao-automatica-em-s", { autopilotDelaySeconds: info.autopilotDelaySeconds })}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {option("APPROVED", t("dev.kyc.aprovar"), "primary")}
        {option("RETRY", t("dev.kyc.pedir-nova-tentativa"), "secondary")}
        {option("REJECTED", t("dev.kyc.reprovar"), "danger")}
      </div>
      {complete.error && (
        <div className="mt-5">
          <FormError>{errorText(complete.error)}</FormError>
        </div>
      )}
      <LinkButton href={BACK} variant="ghost" size="sm" className="mt-5">
        {t("dev.kyc.voltar-sem-concluir")}
      </LinkButton>
    </Card>
  );
}
