import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Only allow same-site relative paths as post-login destinations. */
export function safeReturnTo(v: string | null | undefined, fallback = "/painel") {
  // Browsers read "/\\" as "//", which would lead to another site.
  return v && /^\/(?![/\\])/.test(v) ? v : fallback;
}

/** The sign-in page, coming back to where the user is now. */
export const loginHere = () => `/entrar?returnTo=${encodeURIComponent(location.pathname + location.search)}`;
