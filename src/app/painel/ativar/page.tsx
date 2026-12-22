"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { ArrowRight, Building2, CheckCircle2, Circle, PartyPopper, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { AGE_CONFIRMATION_HREF } from "@/components/account/age-confirmation";
import { EMAIL_CONFIRMATION_HREF } from "@/components/account/email-verification";
import { TermsLink } from "@/components/account/terms-link";
import { PageTitle } from "@/components/dashboard/page-title";
import { SlugStatus } from "@/components/dashboard/slug-status";
import { useSlugCheck } from "@/components/dashboard/use-slug-check";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader, Skeleton } from "@/components/ui/card";
import { Checkbox, Field, FormError, Input } from "@/components/ui/form";
import { isApiError } from "@/lib/api/client";
import { recipients } from "@/lib/api/endpoints";
import { qk, useActivationStatus, usePageAddress } from "@/lib/api/queries";
import type { ActivationRequirement, FormRules } from "@/lib/api/types";
import { maskDocument, onlyDigits } from "@/lib/format";
import { cn } from "@/lib/utils";
import { slugSchema } from "@/lib/validation";
import { useFormRules, useT } from "@/lib/texts/provider";
import type { T, TextKey } from "@/lib/texts/t";

const schema = (t: T, r: FormRules) =>
  z
    .object({
      personType: z.enum(["PF", "PJ"]),
      document: z.string().min(1, t("painel.ativar.informe-o-documento")),
      slug: slugSchema(t, r),
      adult: z.boolean().refine((v) => v, t("painel.ativar.e-preciso-ter-18-anos-ou")),
      terms: z.boolean().refine((v) => v, t("painel.ativar.e-preciso-aceitar-os-termos")),
    })
    .superRefine((v, ctx) => {
      const [rule, typed] = v.personType === "PF" ? [r.cpf, onlyDigits(v.document)] : [r.cnpj, v.document.replace(/[^0-9A-Za-z]/g, "")];
      if (typed.length !== rule.maxLength)
        ctx.addIssue({
          code: "custom",
          path: ["document"],
          message: t(v.personType === "PF" ? "painel.ativar.cpf-deve-ter-11-digitos" : "painel.ativar.cnpj-deve-ter-14-caracteres", { length: rule.maxLength }),
        });
    });
type Values = z.infer<ReturnType<typeof schema>>;

/** How each requirement looks. Which ones exist, their order and whether they are done come from the API. */
const steps: Partial<Record<ActivationRequirement, { title: TextKey; text: TextKey; action?: { href: string; label: TextKey } }>> = {
  EMAIL_VERIFIED: {
    title: "painel.ativar.e-mail-confirmado",
    text: "painel.ativar.use-o-link-que-enviamos-para",
    action: { href: EMAIL_CONFIRMATION_HREF, label: "painel.ativar.confirmar-agora" },
  },
  AGE_CONFIRMED: {
    title: "components.account.age-confirmation.confirmacao-de-idade",
    text: "components.account.age-confirmation.para-receber-doacoes-voce-precisa-ter",
    action: { href: AGE_CONFIRMATION_HREF, label: "painel.ativar.confirmar-agora" },
  },
  MFA_ENABLED: {
    title: "painel.ativar.verificacao-em-duas-etapas",
    text: "painel.ativar.obrigatoria-para-criadores-para-proteger-seu",
    action: { href: "/painel/seguranca", label: "painel.ativar.ligar-agora" },
  },
  PROFILE_DATA: { title: "painel.ativar.dados-e-endereco", text: "painel.ativar.cpf-ou-cnpj-endereco-da-pagina" },
};

const errorField: Record<string, keyof Values> = {
  "invalid-document": "document",
  "document-in-use": "document",
  "invalid-slug": "slug",
  "slug-reserved": "slug",
  "slug-taken": "slug",
  adult: "adult",
};

export default function ActivatePage() {
  const t = useT();
  const rules = useFormRules();
  const pageAddress = usePageAddress();
  const router = useRouter();
  const qc = useQueryClient();
  const status = useActivationStatus();
  const form = useForm<Values>({
    resolver: zodResolver(schema(t, rules)),
    defaultValues: { personType: "PF", document: "", slug: "", adult: false, terms: false },
  });
  const personType = form.watch("personType");
  const slug = form.watch("slug");
  const allChecked = form.watch(["adult", "terms"]).every(Boolean);
  const slugCheck = useSlugCheck(slug);

  useEffect(() => {
    if (status.data?.alreadyRecipient) router.replace("/painel/pagina");
  }, [status.data?.alreadyRecipient, router]);

  const activate = useMutation({
    mutationFn: (v: Values) =>
      recipients.activate({
        personType: v.personType,
        document: v.document,
        slug: v.slug,
        adult: v.adult,
        acceptedTermsVersion: status.data!.termsVersion,
      }),
    onSuccess: (r) => {
      qc.setQueryData(qk.recipient, r);
      qc.invalidateQueries({ queryKey: qk.activation });
      toast.success(t("painel.ativar.sua-pagina-esta-no-ar"));
    },
    onError: (e) => {
      if (!isApiError(e)) return;
      if (e.code === "terms-outdated") {
        qc.invalidateQueries({ queryKey: qk.activation });
        form.setValue("terms", false);
        form.setError("terms", { message: e.message });
      } else if (e.code && errorField[e.code]) {
        form.setError(errorField[e.code], { message: e.message });
      }
      for (const [k, m] of Object.entries(e.fieldErrors)) form.setError(k as keyof Values, { message: m });
    },
  });

  if (status.isLoading) return <Skeleton className="h-96 rounded-2xl" />;
  if (!status.data) return <FormError>{t("painel.ativar.nao-foi-possivel-carregar-o-status")}</FormError>;

  if (activate.isSuccess) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
        <Card className="py-14 text-center">
          <PartyPopper className="mx-auto size-14 text-brand-300" />
          <h1 className="mt-5 font-display text-3xl font-extrabold text-white">{t("painel.ativar.pagina-ativada")}</h1>
          <p className="mx-auto mt-2 max-w-md text-ink-400">
            {t("painel.ativar.voce-ja-pode-receber-doacoes-a")}
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <LinkButton href={`/doar/${activate.data.slug}`}>{t("painel.ativar.ver-minha-pagina")}</LinkButton>
            <LinkButton href="/painel/pagina" variant="outline">
              {t("painel.ativar.personalizar")}
            </LinkButton>
          </div>
        </Card>
      </motion.div>
    );
  }

  const s = status.data;
  const generic =
    activate.error && isApiError(activate.error) && !(activate.error.code && (errorField[activate.error.code] || activate.error.code === "terms-outdated"))
      ? activate.error.message
      : null;
  const e = form.formState.errors;

  return (
    <>
      <PageTitle title={t("painel.ativar.receber-doacoes")}>{t("painel.ativar.ative-seu-perfil-de-criador-e")}</PageTitle>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader title={t("painel.ativar.antes-de-comecar")} />
          <ol className="space-y-4 text-sm">
            {s.requirements.map(({ code, done }) => {
              const step = steps[code];
              return (
                step && (
                  <Req
                    key={code}
                    done={done}
                    title={t(step.title)}
                    text={t(step.text)}
                    action={!done && step.action && <LinkButton href={step.action.href} size="sm" variant="outline">{t(step.action.label)}</LinkButton>}
                  />
                )
              );
            })}
          </ol>
        </Card>

        <Card className={cn(!s.canActivate && "pointer-events-none opacity-50")} aria-disabled={!s.canActivate}>
          <CardHeader title={t("painel.ativar.seus-dados")} description={t("painel.ativar.cpf-cnpj-e-tipo-de-pessoa")} />
          <form onSubmit={form.handleSubmit((v) => activate.mutate(v))} className="space-y-5" noValidate>
            <FormError>{generic}</FormError>
            <Controller
              control={form.control}
              name="personType"
              render={({ field }) => (
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { v: "PF", label: t("enum.PersonType.PF"), sub: t("enum.PixKeyType.CPF"), icon: User },
                      { v: "PJ", label: t("enum.PersonType.PJ"), sub: t("enum.PixKeyType.CNPJ"), icon: Building2 },
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.v}
                      type="button"
                      onClick={() => {
                        field.onChange(o.v);
                        form.setValue("document", "");
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border p-4 text-left transition",
                        field.value === o.v ? "border-brand-400 bg-brand-400/8" : "border-white/10 hover:border-white/20",
                      )}
                    >
                      <o.icon className={cn("size-5", field.value === o.v ? "text-brand-300" : "text-ink-400")} />
                      <span>
                        <span className="block text-sm font-semibold text-white">{o.label}</span>
                        <span className="text-xs text-ink-400">{o.sub}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            />

            <Controller
              control={form.control}
              name="document"
              render={({ field }) => (
                <Field label={t(personType === "PF" ? "enum.PixKeyType.CPF" : "enum.PixKeyType.CNPJ")} htmlFor="document" error={e.document?.message}>
                  <Input
                    id="document"
                    inputMode={personType === "PF" ? "numeric" : "text"}
                    placeholder={personType === "PF" ? "000.000.000-00" : "00.000.000/0000-00"}
                    value={field.value}
                    onChange={(ev) => field.onChange(maskDocument(ev.target.value, personType, rules))}
                    onBlur={field.onBlur}
                  />
                </Field>
              )}
            />

            <Field label={t("painel.ativar.endereco-da-pagina")} htmlFor="slug" error={e.slug?.message}>
              <div className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-ink-850 focus-within:border-brand-400/70">
                <span className="pl-4 text-sm text-ink-400">{pageAddress("")}</span>
                <input
                  id="slug"
                  className="h-11 flex-1 bg-transparent pr-4 text-sm text-white focus:outline-none"
                  placeholder={t("painel.ativar.seu-canal")}
                  autoComplete="off"
                  {...form.register("slug", { setValueAs: (v: string) => v.toLowerCase() })}
                />
              </div>
              {!e.slug && <SlugStatus data={slugCheck.data} checking={slugCheck.checking} show={slugCheck.ready} />}
            </Field>

            <div className="space-y-3 rounded-xl border border-white/8 bg-ink-950/60 p-4">
              <Checkbox label={t("painel.ativar.declaro-que-tenho-18-anos-ou")} {...form.register("adult")} />
              {e.adult && <p className="text-xs text-red-300">{e.adult.message}</p>}
              <Checkbox
                label={
                  <>
                    {t.rich("painel.ativar.li-e-aceito-os-termos-de", { termsVersion: s.termsVersion, termsLink: (c) => <TermsLink document="recipient" version={s.termsVersion}>{c}</TermsLink>, span: (c) => <span className="font-mono text-ink-100">{c}</span> })}
                  </>
                }
                {...form.register("terms")}
              />
              {e.terms && <p className="text-xs text-red-300">{e.terms.message}</p>}
            </div>

            <Button type="submit" className="w-full" loading={activate.isPending} disabled={!s.canActivate || !allChecked}>
              {t("painel.ativar.ativar-minha-pagina")}{" "}<ArrowRight className="size-4" />
            </Button>
            <p className="text-center text-xs text-ink-400">{t("painel.ativar.vamos-pedir-um-codigo-para-confirmar")}</p>
          </form>
        </Card>
      </div>
    </>
  );
}

function Req({ done, title, text, action }: { done: boolean; title: string; text: string; action?: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      {done ? <CheckCircle2 className="size-5 shrink-0 text-brand-300" /> : <Circle className="size-5 shrink-0 text-ink-600" />}
      <div className="flex-1">
        <p className={cn("font-semibold", done ? "text-ink-400" : "text-white")}>{title}</p>
        <p className="mt-0.5 text-ink-400">{text}</p>
        {action && <div className="mt-2">{action}</div>}
      </div>
    </li>
  );
}
