import { IntlMessageFormat } from "intl-messageformat";
import { createElement, Fragment, type ReactNode } from "react";
import type { FormRules } from "@/lib/api/types";
import saved from "./copy.json";

/**
 * Every text on the site comes from GET /public/texts. `saved` is the copy downloaded by the build
 * (scripts/fetch-content.mjs), used until the API answers.
 */
export type TextKey = keyof typeof saved.texts;
export type Texts = Record<string, string>;
export interface Content {
  locale: string;
  version: string;
  texts: Texts;
}

export const copy: Content = saved;
export const copyFormRules: FormRules = saved.formRules;

type Value = string | number | null | undefined;
type Tag = (children: ReactNode) => ReactNode;

/** The parts of a text as separate children, so React does not ask for keys. */
const pieces = (parts: ReactNode) => createElement(Fragment, null, ...[parts].flat());

const LOCALE = "pt-BR";
const formats = new Map<string, IntlMessageFormat>();
function compiled(text: string) {
  let f = formats.get(text);
  if (!f) formats.set(text, (f = new IntlMessageFormat(text, LOCALE)));
  return f;
}

export function createT(live: Texts) {
  const find = (key: string): string | undefined => live[key] ?? copy.texts[key];

  function render(key: string, values?: Record<string, unknown>): unknown {
    const text = find(key);
    if (text === undefined) return key;
    try {
      return compiled(text).format(values as never);
    } catch (e) {
      // A parameter this version of the site doesn't know: better a text with a gap than a broken page.
      console.error(`Text ${key}:`, e);
      return text.replace(/<[^>]*>|\{[^{}]*\}/g, "");
    }
  }

  /** The text of a key, with its parameters. Only `number` parameters go in as numbers; the rest already formatted. */
  const t = (key: TextKey, values?: Record<string, Value>) => String(render(key, values));

  /**
   * A text with tags (<strong>, <link>…). Each tag becomes the component given here: never HTML.
   * When a tag appears more than once with different looks, give one component for each, in order.
   */
  t.rich = (key: TextKey, values: Record<string, Value | Tag | Tag[]>): ReactNode => {
    const wrapped = Object.fromEntries(
      Object.entries(values).map(([name, v]) => {
        if (v === null || typeof v !== "object" && typeof v !== "function") return [name, v];
        const tags = [v].flat();
        let nth = 0;
        return [name, (c: ReactNode[]) => tags[Math.min(nth++, tags.length - 1)](pieces(c))];
      }),
    );
    return pieces(render(key, wrapped) as ReactNode);
  };

  /** The label of a code from the API. Codes the backend may add later fall back to UNKNOWN, then to the code. */
  t.code = (name: string, code: string, values?: Record<string, Value>): string => {
    const [value, part] = code.split(".");
    const suffix = part ? `.${part}` : "";
    const key = [`enum.${name}.${code}`, `enum.${name}.UNKNOWN${suffix}`].find((k) => find(k) !== undefined);
    return key ? String(render(key, values)) : value;
  };

  return t;
}
export type T = ReturnType<typeof createT>;

let current = createT(copy.texts);
/** For code outside React. Components use useT(), which also re-renders when the texts change. */
export const currentT = () => current;
export const setCurrentT = (t: T) => void (current = t);
