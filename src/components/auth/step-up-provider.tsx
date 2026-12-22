"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CodeInput } from "@/components/ui/code-input";
import { FormError } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { errorText, setStepUpHandler } from "@/lib/api/client";
import { me } from "@/lib/api/endpoints";
import { qk } from "@/lib/api/queries";
import type { MfaMethod } from "@/lib/api/types";
import { useFormRules, useT } from "@/lib/texts/provider";

/**
 * Any request answering 403 step-up-required opens this dialog. After the user confirms
 * with a code, the original request is repeated automatically by the API client.
 */
export function StepUpProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const { minLength: codeLength = 0 } = useFormRules().oneTimeCode;
  const qc = useQueryClient();
  const [method, setMethod] = useState<MfaMethod | null>(null);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const finish = useCallback((ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOpen(false);
  }, []);

  useEffect(() => {
    setStepUpHandler(async (m) => {
      const resolved = m ?? (await me.stepUpStatus().then((s) => s.method).catch(() => "EMAIL_OTP" as const));
      setMethod(resolved);
      setCode("");
      setError(null);
      setSent(false);
      setUseRecovery(false);
      setOpen(true);
      return new Promise<boolean>((resolve) => {
        resolver.current = resolve;
      });
    });
    return () => setStepUpHandler(null);
  }, []);

  async function sendEmail() {
    setBusy(true);
    setError(null);
    try {
      await me.stepUpSendEmailCode();
      setSent(true);
      toast.success(t("components.auth.step-up-provider.enviamos-um-codigo-para-o-seu"));
    } catch (e) {
      setError(errorText(e as Error));
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await me.stepUpVerify({ code });
      qc.invalidateQueries({ queryKey: qk.stepUp });
      if (method === "EMAIL_OTP") {
        // A correct code sent by e-mail also confirms the address in the backend.
        qc.invalidateQueries({ queryKey: qk.me, exact: true });
        qc.invalidateQueries({ queryKey: qk.activation });
      }
      finish(true);
    } catch (err) {
      setError(errorText(err as Error));
    } finally {
      setBusy(false);
    }
  }

  const isApp = method === "APP_TOTP";

  return (
    <>
      {children}
      <Modal
        open={open}
        onClose={() => finish(false)}
        title={
          <span className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-brand-300" />{" "}{t("components.auth.step-up-provider.confirme-que-e-voce")}
          </span>
        }
        description={
          isApp
            ? t("components.auth.step-up-provider.esta-operacao-e-sensivel-digite-o")
            : t("components.auth.step-up-provider.esta-operacao-e-sensivel-enviaremos-um", { codeLength })
        }
      >
        <form onSubmit={verify} className="space-y-4">
          {!isApp && !sent ? (
            <Button type="button" className="w-full" loading={busy} onClick={sendEmail}>
              {t("components.auth.step-up-provider.enviar-codigo-por-e-mail")}
            </Button>
          ) : (
            <>
              <CodeInput value={code} onChange={setCode} allowRecovery={useRecovery} autoFocus />
              <FormError>{error}</FormError>
              <Button type="submit" className="w-full" loading={busy} disabled={code.length < codeLength}>
                {t("components.auth.step-up-provider.confirmar")}
              </Button>
              <div className="flex justify-between text-xs">
                {isApp ? (
                  <button type="button" className="text-ink-400 hover:text-brand-300" onClick={() => setUseRecovery((v) => !v)}>
                    {useRecovery ? t("components.auth.step-up-provider.usar-codigo-do-aplicativo") : t("components.auth.step-up-provider.usar-codigo-de-recuperacao")}
                  </button>
                ) : (
                  <button type="button" className="text-ink-400 hover:text-brand-300" onClick={sendEmail} disabled={busy}>
                    {t("components.auth.step-up-provider.reenviar-codigo")}
                  </button>
                )}
              </div>
            </>
          )}
          {!sent && !isApp && <FormError>{error}</FormError>}
        </form>
      </Modal>
    </>
  );
}
