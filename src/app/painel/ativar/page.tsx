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
import { EMAIL_CONFIRMATION_HREF } from "@/components/account/email-verification";
import { RecipientTermsLink } from "@/components/account/recipient-terms";
import { PageTitle } from "@/components/dashboard/page-title";
import { SlugStatus } from "@/components/dashboard/slug-status";
import { useSlugCheck } from "@/components/dashboard/use-slug-check";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader, Skeleton } from "@/components/ui/card";
import { Checkbox, Field, FormError, Input } from "@/components/ui/form";
import { isApiError } from "@/lib/api/client";
import { recipients } from "@/lib/api/endpoints";
import { qk, useActivationStatus } from "@/lib/api/queries";
import { maskDocument, onlyDigits } from "@/lib/format";
import { cn } from "@/lib/utils";
import { slugSchema } from "@/lib/validation";

const schema = z
  .object({
    personType: z.enum(["PF", "PJ"]),
    document: z.string().min(1, "Informe o documento"),
    slug: slugSchema,
    adult: z.boolean().refine((v) => v, "É preciso ter 18 anos ou mais"),
    terms: z.boolean().refine((v) => v, "É preciso aceitar os termos"),
  })
  .superRefine((v, ctx) => {
    const len = v.personType === "PF" ? onlyDigits(v.document).length : v.document.replace(/[^0-9A-Za-z]/g, "").length;
    if (len !== (v.personType === "PF" ? 11 : 14))
      ctx.addIssue({ code: "custom", path: ["document"], message: v.personType === "PF" ? "CPF deve ter 11 dígitos" : "CNPJ deve ter 14 caracteres" });
  });
type Values = z.infer<typeof schema>;

const errorField: Record<string, keyof Values> = {
  "invalid-document": "document",
  "document-in-use": "document",
  "invalid-slug": "slug",
  "slug-reserved": "slug",
  "slug-taken": "slug",
  adult: "adult",
};

export default function ActivatePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const status = useActivationStatus();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { personType: "PF", document: "", slug: "", adult: false, terms: false },
  });
  const personType = form.watch("personType");
  const slug = form.watch("slug");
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
      toast.success("Sua página está no ar! 🎉");
    },
    onError: (e) => {
      if (!isApiError(e)) return;
      if (e.code === "terms-outdated") {
        qc.invalidateQueries({ queryKey: qk.activation });
        form.setValue("terms", false);
        form.setError("terms", { message: "Os termos foram atualizados. Leia e aceite a nova versão." });
      } else if (e.code && errorField[e.code]) {
        form.setError(errorField[e.code], { message: e.message });
      }
      for (const [k, m] of Object.entries(e.fieldErrors)) form.setError(k as keyof Values, { message: m });
    },
  });

  if (status.isLoading) return <Skeleton className="h-96 rounded-2xl" />;
  if (!status.data) return <FormError>Não foi possível carregar o status de ativação.</FormError>;

  if (activate.isSuccess) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
        <Card className="py-14 text-center">
          <PartyPopper className="mx-auto size-14 text-brand-300" />
          <h1 className="mt-5 font-display text-3xl font-extrabold text-white">Página ativada!</h1>
          <p className="mx-auto mt-2 max-w-md text-ink-400">
            Você já pode receber doações. A verificação de identidade será pedida só no seu primeiro saque.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <LinkButton href={`/doar/${activate.data.slug}`}>Ver minha página</LinkButton>
            <LinkButton href="/painel/pagina" variant="outline">
              Personalizar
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
      <PageTitle title="Receber doações">Ative seu perfil de criador e ganhe sua página de doação.</PageTitle>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader title="Antes de começar" />
          <ol className="space-y-4 text-sm">
            <Req
              done={s.emailVerified}
              title="E-mail confirmado"
              text="Use o link que enviamos para o seu e-mail. Não chegou? Peça outro."
              action={!s.emailVerified && <LinkButton href={EMAIL_CONFIRMATION_HREF} size="sm" variant="outline">Confirmar agora</LinkButton>}
            />
            <Req
              done={s.mfaEnabled}
              title="Verificação em duas etapas"
              text="Obrigatória para criadores, para proteger seu dinheiro."
              action={!s.mfaEnabled && <LinkButton href="/painel/seguranca" size="sm" variant="outline">Ligar agora</LinkButton>}
            />
            <Req done={false} title="Dados e endereço" text="CPF ou CNPJ, endereço da página e aceite dos termos." />
          </ol>
        </Card>

        <Card className={cn(!s.canActivate && "pointer-events-none opacity-50")} aria-disabled={!s.canActivate}>
          <CardHeader title="Seus dados" description="CPF/CNPJ e tipo de pessoa não podem ser trocados depois." />
          <form onSubmit={form.handleSubmit((v) => activate.mutate(v))} className="space-y-5" noValidate>
            <FormError>{generic}</FormError>
            <Controller
              control={form.control}
              name="personType"
              render={({ field }) => (
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { v: "PF", label: "Pessoa física", sub: "CPF", icon: User },
                      { v: "PJ", label: "Pessoa jurídica", sub: "CNPJ", icon: Building2 },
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
                <Field label={personType === "PF" ? "CPF" : "CNPJ"} htmlFor="document" error={e.document?.message}>
                  <Input
                    id="document"
                    inputMode={personType === "PF" ? "numeric" : "text"}
                    placeholder={personType === "PF" ? "000.000.000-00" : "00.000.000/0000-00"}
                    value={field.value}
                    onChange={(ev) => field.onChange(maskDocument(ev.target.value, personType))}
                    onBlur={field.onBlur}
                  />
                </Field>
              )}
            />

            <Field label="Endereço da página" htmlFor="slug" error={e.slug?.message}>
              <div className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-ink-850 focus-within:border-brand-400/70">
                <span className="pl-4 text-sm text-ink-400">kimpix/doar/</span>
                <input
                  id="slug"
                  className="h-11 flex-1 bg-transparent pr-4 text-sm text-white focus:outline-none"
                  placeholder="seu-canal"
                  autoComplete="off"
                  {...form.register("slug", { setValueAs: (v: string) => v.toLowerCase() })}
                />
              </div>
              {!e.slug && <SlugStatus data={slugCheck.data} checking={slugCheck.checking} show={slug.length >= 3} />}
            </Field>

            <div className="space-y-3 rounded-xl border border-white/8 bg-ink-950/60 p-4">
              <Checkbox label="Declaro que tenho 18 anos ou mais." {...form.register("adult")} />
              {e.adult && <p className="text-xs text-red-300">{e.adult.message}</p>}
              <Checkbox
                label={
                  <>
                    Li e aceito os <RecipientTermsLink version={s.termsVersion}>termos de uso para criadores</RecipientTermsLink> (versão{" "}
                    <span className="font-mono text-ink-100">{s.termsVersion}</span>).
                  </>
                }
                {...form.register("terms")}
              />
              {e.terms && <p className="text-xs text-red-300">{e.terms.message}</p>}
            </div>

            <Button type="submit" className="w-full" loading={activate.isPending} disabled={!s.canActivate}>
              Ativar minha página <ArrowRight className="size-4" />
            </Button>
            <p className="text-center text-xs text-ink-400">Vamos pedir um código para confirmar que é você.</p>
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
