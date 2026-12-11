import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Only allow same-site relative paths as post-login destinations. */
export function safeReturnTo(v: string | null | undefined, fallback = "/painel") {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : fallback;
}
