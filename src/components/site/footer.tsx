import Link from "next/link";
import { Logo } from "@/components/brand/logo";

const cols = [
  {
    title: "Produto",
    links: [
      { href: "/#como-funciona", label: "Como funciona" },
      { href: "/#recursos", label: "Recursos" },
      { href: "/#taxas", label: "Taxas" },
    ],
  },
  {
    title: "Conta",
    links: [
      { href: "/cadastro", label: "Criar conta" },
      { href: "/entrar", label: "Entrar" },
      { href: "/esqueci-senha", label: "Esqueci minha senha" },
    ],
  },
  {
    title: "Ajuda",
    links: [{ href: "/#faq", label: "Perguntas frequentes" }],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-white/6 bg-ink-950">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-400">
            A forma mais simples de transformar o carinho do seu público em renda, com Pix e alertas ao vivo.
          </p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h3 className="text-sm font-semibold text-white">{c.title}</h3>
            <ul className="mt-4 space-y-2.5">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-ink-400 hover:text-brand-300">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/6 py-6 text-center text-xs text-ink-400">
        © {new Date().getFullYear()} KimPix. Todos os direitos reservados.
      </div>
    </footer>
  );
}
