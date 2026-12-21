"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, ScanFace } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { toast } from "sonner";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { isApiError } from "@/lib/api/client";
import { simulator } from "@/lib/api/endpoints";
import { qk, usePlatformInfo, useVerification } from "@/lib/api/queries";
import type { SimulatedKycResult } from "@/lib/api/types";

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

  if (!reference) return <FormError>Falta a referência da verificação no endereço. Volte e comece de novo.</FormError>;

  const option = (result: SimulatedKycResult, label: string, variant: "primary" | "secondary" | "danger") => (
    <Button variant={variant} loading={complete.isPending && complete.variables === result} disabled={complete.isPending} onClick={() => complete.mutate(result)}>
      {label}
    </Button>
  );

  return (
    <Card>
      <CardHeader icon={<ScanFace className="size-5" />} title="Verificação simulada" description="Aqui ficaria a página do parceiro de verificação." />
      {info?.autopilotDelaySeconds != null && (
        <p className="mb-5 flex items-center gap-2 text-sm text-amber-200">
          <Loader2 className="size-4 animate-spin" /> aprovação automática em ~{info.autopilotDelaySeconds} s
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {option("APPROVED", "Aprovar", "primary")}
        {option("RETRY", "Pedir nova tentativa", "secondary")}
        {option("REJECTED", "Reprovar", "danger")}
      </div>
      {complete.error && (
        <div className="mt-5">
          <FormError>{complete.error.message}</FormError>
        </div>
      )}
      <LinkButton href={BACK} variant="ghost" size="sm" className="mt-5">
        Voltar sem concluir
      </LinkButton>
    </Card>
  );
}
