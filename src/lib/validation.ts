import { z } from "zod";
import type { FormRule, FormRules } from "@/lib/api/types";
import type { T } from "@/lib/texts/t";

/** The first characters-long problem of a text field, using the backend's limits. */
function text(t: T, rule: FormRule, tooShort = t("lib.validation.minimo-de-caracteres", { minLength: rule.minLength })) {
  let s = z.string();
  if (rule.minLength != null) s = s.min(rule.minLength, tooShort);
  if (rule.maxLength != null) s = s.max(rule.maxLength, t("lib.validation.maximo-de-caracteres", { maxLength: rule.maxLength }));
  return s;
}
const matches = (rule: FormRule) => (v: string) => !rule.pattern || new RegExp(rule.pattern, "u").test(v);

export const displayNameSchema = (t: T, r: FormRules) =>
  z.string().trim().pipe(text(t, r.displayName).refine(matches(r.displayName), t("lib.validation.use-letras-numeros-espaco-ou")));

export const slugSchema = (t: T, r: FormRules) =>
  z.string().trim().toLowerCase().pipe(text(t, r.slug).refine(matches(r.slug), t("lib.validation.use-letras-minusculas-sem-acento-numeros")));

export const passwordSchema = (t: T, r: FormRules) =>
  text(t, r.password, t("lib.validation.a-senha-precisa-ter-pelo-menos", { minLength: r.password.minLength }));
