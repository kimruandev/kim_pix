import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden border-r border-white/6 bg-ink-900 lg:block">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_30%_40%,black,transparent_75%)]" />
        <div className="absolute -top-32 -left-32 size-[520px] rounded-full bg-brand-500/20 blur-[130px]" />
        <div className="absolute -right-24 bottom-0 size-[420px] rounded-full bg-volt-600/25 blur-[120px]" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Logo />
          <div>
            <h2 className="font-display text-5xl leading-[1.02] font-extrabold tracking-tight text-white uppercase">
              Cada Pix,
              <br />
              <span className="text-gradient">um momento</span>
              <br />
              na sua live.
            </h2>
            <p className="mt-5 max-w-sm text-ink-400">Alertas ao vivo, saque rápido e seus dados sempre protegidos.</p>
          </div>
          <p className="text-xs text-ink-400">© {new Date().getFullYear()} KimPix</p>
        </div>
      </aside>
      <main className="flex flex-col px-5 py-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="m-auto w-full max-w-md py-10">{children}</div>
      </main>
    </div>
  );
}
