const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const toNumber = (v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === "") return 0;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

export const formatBRL = (v: string | number | null | undefined) => brl.format(toNumber(v));

/** API money format: decimal string with 2 places. */
export const toMoney = (v: number) => v.toFixed(2);

/** Platform fee for a donation: percentage with a minimum. */
export function computeFee(amount: number, percentage: string | number, minFee: string | number) {
  const pct = toNumber(percentage);
  const fee = amount <= 0 ? 0 : Math.max(Math.round(amount * pct) / 100, toNumber(minFee));
  return { fee, net: Math.max(amount - fee, 0) };
}

export const formatDateTime = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "—";

export const formatDate = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(new Date(iso)) : "—";

export const onlyDigits = (s: string) => s.replace(/\D/g, "");

/** Mask a CPF (11 digits) or CNPJ (14) while the user types. */
export function maskDocument(raw: string, type: "PF" | "PJ") {
  if (type === "PF") {
    const d = onlyDigits(raw).slice(0, 11);
    return d
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1-$2");
  }
  const d = raw.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 14);
  return d
    .replace(/^(\w{2})(\w)/, "$1.$2")
    .replace(/^(\w{2})\.(\w{3})(\w)/, "$1.$2.$3")
    .replace(/\.(\w{3})(\w)/, ".$1/$2")
    .replace(/(\w{4})(\w)/, "$1-$2");
}
