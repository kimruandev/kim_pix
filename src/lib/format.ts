import type { FormRules } from "@/lib/api/types";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const toNumber = (v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === "") return 0;
  // "20.00" from the API, or "1.234,56" as typed in Brazil: with a comma, dots separate thousands.
  const n = typeof v === "number" ? v : Number(v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v);
  return Number.isFinite(n) ? n : 0;
};

export const formatBRL = (v: string | number | null | undefined) => brl.format(toNumber(v));

/** API money format: decimal string with 2 places. */
export const toMoney = (v: number) => v.toFixed(2);

export const formatDateTime = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "—";

export const formatDate = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(new Date(iso)) : "—";

export const onlyDigits = (s: string) => s.replace(/\D/g, "");

type DocumentRules = Pick<FormRules, "cpf" | "cnpj">;

/** Mask a CPF or CNPJ while the user types, dropping what goes past the backend's limit. */
export function maskDocument(raw: string, type: "PF" | "PJ", rules: DocumentRules) {
  if (type === "PF") {
    const d = onlyDigits(raw).slice(0, rules.cpf.maxLength);
    return d
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1-$2");
  }
  const d = raw.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, rules.cnpj.maxLength);
  return d
    .replace(/^(\w{2})(\w)/, "$1.$2")
    .replace(/^(\w{2})\.(\w{3})(\w)/, "$1.$2.$3")
    .replace(/\.(\w{3})(\w)/, ".$1/$2")
    .replace(/(\w{4})(\w)/, "$1-$2");
}

/** For a field that takes either: a CPF until it has a letter or too many digits for one, then a CNPJ. */
export function maskCpfOrCnpj(raw: string, rules: DocumentRules) {
  const typed = raw.replace(/[^0-9A-Za-z]/g, "");
  const isCpf = /^\d*$/.test(typed) && typed.length <= (rules.cpf.maxLength ?? 0);
  return maskDocument(typed, isCpf ? "PF" : "PJ", rules);
}

/** "Ana Live" -> "AL". Shown until creators can have an avatar. */
export const initials = (name: string) => {
  const parts = name.trim().split(/[\s_.-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
};
