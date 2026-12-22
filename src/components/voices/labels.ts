import type { AdminVoice } from "@/lib/api/types";
import { formatBRL } from "@/lib/format";
import type { T } from "@/lib/texts/t";

export const GENDERS: AdminVoice["gender"][] = ["FEMALE", "MALE", "NEUTRAL"];
export const TIERS: AdminVoice["tier"][] = ["BASIC", "INTERMEDIATE", "PREMIUM"];
export const PROVIDERS: AdminVoice["provider"][] = ["GOOGLE", "AZURE", "ELEVENLABS"];
export const CATEGORIES: AdminVoice["category"][] = ["STANDARD", "CHARACTER"];

export const fromAmount = (t: T, min: string | null) =>
  min ? t("components.voices.labels.a-partir-de", { min: formatBRL(min) }) : t("components.voices.labels.qualquer-valor");
