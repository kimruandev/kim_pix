import type { PublicVoice } from "@/lib/api/types";
import { formatBRL } from "@/lib/format";

export const genderLabels: Record<PublicVoice["gender"], string> = { FEMALE: "Feminina", MALE: "Masculina", NEUTRAL: "Neutra" };
export const tierLabels: Record<PublicVoice["tier"], string> = { BASIC: "Básica", INTERMEDIATE: "Intermediária", PREMIUM: "Premium" };
export const fromAmount = (min: string | null) => (min ? `a partir de ${formatBRL(min)}` : "qualquer valor");
