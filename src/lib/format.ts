import type { FormRules, PixKeyType } from "@/lib/api/types";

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

/** The backend counts days in Brasília, wherever the creator is. */
const BRASILIA = "America/Sao_Paulo";

export const formatBrasiliaDateTime = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: BRASILIA }).format(new Date(iso));

/** Today in Brasília, as "2026-12-31". */
export const brasiliaToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: BRASILIA }).format(new Date());

/** A calendar day ("2026-12-31"), shown as it came: it has no time zone to convert. */
export const formatDay = (day: string, options: Intl.DateTimeFormatOptions = { dateStyle: "short" }) =>
  new Intl.DateTimeFormat("pt-BR", { ...options, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

export function addDays(day: string, days: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A date from the API in the format of <input type="datetime-local">, in the browser's time zone. */
export function toDateTimeInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export const onlyDigits = (s: string) => s.replace(/\D/g, "");

/** Price as typed in Brazil: digits fill the cents first (1250 -> "12,50"). Drops digits that do not fit in `max`, the largest Pix, from the backend. */
export function maskMoney(raw: string, max = "") {
  const digits = onlyDigits(raw).replace(/^0+/, "").slice(0, onlyDigits(max).length || undefined);
  if (!digits) return "";
  const cents = digits.padStart(3, "0");
  return `${cents.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, ".")},${cents.slice(-2)}`;
}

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

/** Puts the characters in the places marked 0. What does not fit is dropped. */
function fill(layout: string, chars: string) {
  let out = "";
  let next = 0;
  for (const c of layout) {
    if (next === chars.length) break;
    out += c === "0" ? chars[next++] : c;
  }
  return out;
}

function maskPhone(raw: string) {
  const digits = onlyDigits(raw);
  // With the country code: typed with "+", or pasted as plain digits (5511999998888).
  if (/^\s*\+/.test(raw) || /^\s*55\d{10,11}\s*$/.test(raw))
    return digits ? fill(digits.length > 12 ? "+00 (00) 00000-0000" : "+00 (00) 0000-0000", digits) : "+";
  return fill(digits.length > 10 ? "(00) 00000-0000" : "(00) 0000-0000", digits);
}

/** Mask a Pix key of the given type while the user types. Whether the key is valid is the backend's call. */
export function maskPixKey(raw: string, type: PixKeyType, rules: Pick<FormRules, "cpf" | "cnpj" | "pixKeyEmail">) {
  switch (type) {
    case "CPF":
      return maskDocument(raw, "PF", rules);
    case "CNPJ":
      return maskDocument(raw, "PJ", rules);
    case "PHONE":
      return maskPhone(raw);
    case "RANDOM":
      return fill("00000000-0000-0000-0000-000000000000", raw.toLowerCase().replace(/[^0-9a-f]/g, ""));
    case "EMAIL":
      return raw.replace(/\s/g, "").slice(0, rules.pixKeyEmail.maxLength);
  }
}

/** "Ana Live" -> "AL". Shown when there is no image. */
export const initials = (name: string) => {
  const parts = name.trim().split(/[\s_.-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
};
