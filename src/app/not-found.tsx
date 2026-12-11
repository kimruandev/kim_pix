import { LogoMark } from "@/components/brand/logo";
import { LinkButton } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-5 text-center">
      <div>
        <LogoMark className="mx-auto size-14" />
        <p className="mt-6 font-display text-8xl font-extrabold text-white/10">404</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-white">Página não encontrada</h1>
        <p className="mt-3 text-ink-400">O endereço que você acessou não existe.</p>
        <LinkButton href="/" className="mt-8">
          Voltar para o início
        </LinkButton>
      </div>
    </div>
  );
}
