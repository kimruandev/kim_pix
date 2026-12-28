"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { toast } from "sonner";
import { Card, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/form";
import { errorText } from "@/lib/api/client";
import { me as meApi } from "@/lib/api/endpoints";
import { qk } from "@/lib/api/queries";
import type { MeResponse } from "@/lib/api/types";
import { useT } from "@/lib/texts/provider";

/** Whether the account appears in the creators' donor rankings. */
export function RankingCard({ me }: { me: MeResponse }) {
  const t = useT();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: meApi.setRanking,
    onSuccess: (account) => {
      qc.setQueryData(qk.me, account);
      toast.success(t("painel.seguranca.ranking-salvo"));
    },
    onError: (e) => toast.error(errorText(e)),
  });
  // A backend without the ranking does not send the field.
  if (me.showInRankings === undefined) return null;

  return (
    <Card>
      <CardHeader icon={<Trophy className="size-5" />} title={t("painel.seguranca.ranking")} description={t("painel.seguranca.ranking-explicacao")} />
      <Checkbox
        checked={save.isPending ? save.variables : me.showInRankings}
        disabled={save.isPending}
        onChange={(e) => save.mutate(e.target.checked)}
        label={t("painel.seguranca.ranking-aparecer")}
      />
    </Card>
  );
}
