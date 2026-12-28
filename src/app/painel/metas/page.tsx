"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Flag, History, Target } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageTitle } from "@/components/dashboard/page-title";
import { RequireRecipient } from "@/components/dashboard/require-recipient";
import { GoalBar } from "@/components/engagement/goal-bar";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, Skeleton } from "@/components/ui/card";
import { Field, FormError, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { MoneyInput } from "@/components/ui/money-input";
import { errorText, isApiError } from "@/lib/api/client";
import { goals } from "@/lib/api/endpoints";
import { qk, useGoals } from "@/lib/api/queries";
import type { Goal } from "@/lib/api/types";
import { formatBRL, formatDateTime, maskMoney, toDateTimeInput, toMoney, toNumber } from "@/lib/format";
import { useFormRules, useT } from "@/lib/texts/provider";

export default function GoalsPage() {
  return (
    <RequireRecipient>
      <Content />
    </RequireRecipient>
  );
}

function Content() {
  const t = useT();
  const { data, error } = useGoals();
  if (!data) return error ? <FormError>{errorText(error)}</FormError> : <Skeleton className="h-96 rounded-2xl" />;

  return (
    <>
      <PageTitle title={t("painel.metas.titulo")}>{t("painel.metas.explicacao")}</PageTitle>
      <div className="space-y-6">
        {data.active ? (
          <ActiveGoal key={data.active.id} goal={data.active} />
        ) : (
          <Card>
            <CardHeader icon={<Target className="size-5" />} title={t("painel.metas.criar")} description={t("painel.metas.sem-meta")} />
            <GoalForm />
          </Card>
        )}
        {data.finished.length > 0 && (
          <Card>
            <CardHeader icon={<History className="size-5" />} title={t("painel.metas.anteriores")} />
            <ul className="divide-y divide-white/8">
              {data.finished.map((g) => (
                <li key={g.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 text-sm first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="font-semibold break-words text-white">{g.title}</p>
                    <p className="text-xs text-ink-400">{t("painel.metas.encerrada-em", { finishedAt: formatDateTime(g.finishedAt) })}</p>
                  </div>
                  <p className="flex items-center gap-3 text-ink-300">
                    {t("painel.metas.arrecadado", { raisedAmount: formatBRL(g.raisedAmount), targetAmount: formatBRL(g.targetAmount) })}
                    <Badge tone={g.reached ? "brand" : "neutral"}>{g.percentage}%</Badge>
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}

function ActiveGoal({ goal }: { goal: Goal }) {
  const t = useT();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const finish = useMutation({
    mutationFn: () => goals.finish(goal.id),
    onError: (e) => toast.error(errorText(e)),
    onSettled: () => {
      setConfirm(false);
      return qc.invalidateQueries({ queryKey: qk.goals });
    },
  });

  return (
    <Card>
      <CardHeader
        icon={<Target className="size-5" />}
        title={editing ? t("painel.metas.editar") : t("painel.metas.titulo")}
        description={t("painel.metas.o-que-conta")}
        action={<Badge tone="brand">{t.code("GoalStatus", goal.status)}</Badge>}
      />
      {editing ? (
        <GoalForm goal={goal} onClose={() => setEditing(false)} />
      ) : (
        <>
          <GoalBar goal={goal} />
          {goal.reached && <p className="mt-3 text-sm text-brand-300">{t("painel.metas.batida")}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => setEditing(true)}>
              {t("painel.metas.editar")}
            </Button>
            <Button variant="ghost" onClick={() => setConfirm(true)}>
              <Flag className="size-4" /> {t("painel.metas.encerrar")}
            </Button>
          </div>
        </>
      )}
      <Modal open={confirm} onClose={() => setConfirm(false)} title={t("painel.metas.encerrar")} description={t("painel.metas.encerrar-explicacao")}>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            {t("painel.metas.cancelar")}
          </Button>
          <Button variant="danger" loading={finish.isPending} onClick={() => finish.mutate()}>
            {t("painel.metas.encerrar")}
          </Button>
        </div>
      </Modal>
    </Card>
  );
}

/** Creates a goal, or edits the given one. What is valid is the backend's call: its messages show on the fields. */
function GoalForm({ goal, onClose }: { goal?: Goal; onClose?: () => void }) {
  const t = useT();
  const { maxLength } = useFormRules().goalTitle;
  const qc = useQueryClient();
  const [title, setTitle] = useState(goal?.title ?? "");
  const [target, setTarget] = useState(maskMoney(goal?.targetAmount ?? ""));
  const [startsAt, setStartsAt] = useState(toDateTimeInput(goal?.startsAt));
  const [endsAt, setEndsAt] = useState(toDateTimeInput(goal?.endsAt));

  const save = useMutation({
    mutationFn: () => {
      const body = {
        title,
        targetAmount: toMoney(toNumber(target)),
        startsAt: dateToSend(startsAt, goal?.startsAt),
        endsAt: dateToSend(endsAt, goal?.endsAt),
      };
      return goal ? goals.update(goal.id, body) : goals.create(body);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.goals });
      onClose?.();
    },
    onError: (e) => {
      // The goal was created or finished in another tab, or its end date came: show how it is now.
      if (isApiError(e, "goal-already-active") || isApiError(e, "goal-finished") || isApiError(e, "goal-not-found")) {
        toast.error(errorText(e));
        qc.invalidateQueries({ queryKey: qk.goals });
      }
    },
  });
  const fields = isApiError(save.error) ? save.error.fieldErrors : {};
  const general = save.error && !["title", "targetAmount", "startsAt", "endsAt"].some((f) => fields[f]) ? errorText(save.error) : null;

  return (
    // Without noValidate: the browser refuses a date typed halfway, which would otherwise arrive here as an empty one.
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("painel.metas.nome")} htmlFor="goal-title" error={fields.title}>
          <Input id="goal-title" value={title} maxLength={maxLength} onChange={(e) => setTitle(e.target.value)} placeholder={t("painel.metas.nome-de-exemplo")} aria-invalid={!!fields.title} />
        </Field>
        <Field label={t("painel.metas.valor")} htmlFor="goal-target" error={fields.targetAmount}>
          <MoneyInput id="goal-target" value={target} onChange={setTarget} aria-invalid={!!fields.targetAmount} />
        </Field>
        <Field label={t("painel.metas.comeca-em")} htmlFor="goal-start" error={fields.startsAt} hint={goal ? undefined : t("painel.metas.comeca-em-ajuda")}>
          <Input id="goal-start" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} aria-invalid={!!fields.startsAt} />
        </Field>
        <Field label={t("painel.metas.termina-em")} htmlFor="goal-end" error={fields.endsAt} hint={t("painel.metas.termina-em-ajuda")}>
          <Input id="goal-end" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} aria-invalid={!!fields.endsAt} />
        </Field>
      </div>
      <FormError>{general}</FormError>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={save.isPending}>
          {goal ? t("painel.metas.salvar") : t("painel.metas.criar")}
        </Button>
        {onClose && (
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("painel.metas.cancelar")}
          </Button>
        )}
      </div>
    </form>
  );
}

/** The field has no seconds: a date that was not touched goes back exactly as it came. Blank is not sent. */
function dateToSend(typed: string, current?: string | null) {
  if (!typed) return undefined;
  return current && typed === toDateTimeInput(current) ? current : new Date(typed).toISOString();
}
