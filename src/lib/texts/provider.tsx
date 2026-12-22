"use client";

import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { publicApi } from "@/lib/api/endpoints";
import type { FormRules } from "@/lib/api/types";
import { copy, copyFormRules, createT, currentT, setCurrentT, type Content, type T } from "./t";

const FRESH = 5 * 60_000; // same as the API's Cache-Control

const TextsContext = createContext<T>(currentT());
const FormRulesContext = createContext<FormRules>(copyFormRules);

/** Texts and form limits from the API. Starts with `initial` (or the build's copy) and refreshes in the background. */
export function ContentProvider({ initial, children }: { initial?: Content | null; children: ReactNode }) {
  const first = initial ?? copy;
  const { data: content = first } = useQuery({ queryKey: ["texts"], queryFn: publicApi.texts, staleTime: FRESH, placeholderData: first });
  const { data: rules = copyFormRules } = useQuery({ queryKey: ["form-rules"], queryFn: publicApi.formRules, staleTime: FRESH, placeholderData: copyFormRules });
  const t = useMemo(() => createT(content.texts), [content]);
  useEffect(() => setCurrentT(t), [t]);

  return (
    <TextsContext value={t}>
      <FormRulesContext value={rules}>{children}</FormRulesContext>
    </TextsContext>
  );
}

export const useT = () => useContext(TextsContext);
/** The limits the backend validates with. It checks everything again: these only avoid a round trip. */
export const useFormRules = () => useContext(FormRulesContext);
