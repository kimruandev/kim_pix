import { currentT } from "@/lib/texts/t";
import type { MfaMethod, ProblemCode, ProblemDetails } from "./types";

/** Error thrown for any non-2xx response. `code` is the problem's short id, e.g. "step-up-required". */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly problem: ProblemDetails;

  constructor(status: number, problem: ProblemDetails) {
    super(problem.detail ?? problem.title ?? currentT()("lib.api.client.erro", { status }));
    this.name = "ApiError";
    this.status = status;
    this.problem = problem;
    this.code = problemCode(problem);
  }

  /** Field errors, keyed by field name, when the backend sends them. */
  get fieldErrors(): Record<string, string> {
    return (this.problem.fieldErrors as Record<string, string> | undefined) ?? {};
  }
}

/**
 * The problem's short id: the `code` field if present, otherwise the last segment of `type`.
 * The KimPix backend uses URNs ("urn:problem:step-up-required"); URLs
 * ("https://…/problems/step-up-required") work too.
 */
function problemCode(p: ProblemDetails): string | undefined {
  if (typeof p.code === "string") return p.code;
  if (p.type && p.type !== "about:blank") {
    const last = p.type.split(/[/#:]/).filter(Boolean).pop();
    if (last) return last;
  }
  return undefined;
}

export function isApiError(e: unknown, code?: ProblemCode): e is ApiError {
  return e instanceof ApiError && (code === undefined || e.code === code);
}

/**
 * What to show for a failed request, always in the backend's words: the field messages when there are any
 * (the general `detail` only says that the data is invalid), otherwise `detail`.
 */
export function errorText(e: Error): string {
  if (!(e instanceof ApiError)) return currentT()("lib.api.client.nao-foi-possivel-falar-com-o");
  return Object.values(e.fieldErrors).join(" ") || e.message;
}

/* ------------------------------------------------------------------ CSRF */

let csrf: { header: string; token: string } | null = null;

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

async function csrfHeader(): Promise<[string, string]> {
  if (!csrf) {
    const res = await fetch("/api/v1/auth/csrf", { credentials: "include" });
    const body = (await res.json().catch(() => ({}))) as { headerName?: string; token?: string };
    csrf = { header: body.headerName ?? "X-XSRF-TOKEN", token: body.token ?? "" };
  }
  // The cookie is the source of truth: the server rotates it on login.
  return [csrf.header, readCookie("XSRF-TOKEN") ?? csrf.token];
}

/** Forget the cached CSRF token (the server rotates it on login and logout). */
export function resetCsrf() {
  csrf = null;
}

/* --------------------------------------------------------------- step-up */

type StepUpHandler = (method: MfaMethod | undefined) => Promise<boolean>;
let stepUpHandler: StepUpHandler | null = null;

/**
 * Registered by <StepUpProvider>. When an operation answers 403 step-up-required, the client
 * asks this handler to confirm the user's identity and, if it succeeds, repeats the request.
 */
export function setStepUpHandler(h: StepUpHandler | null) {
  stepUpHandler = h;
}

/* ---------------------------------------------------------- lost session */

type SessionExpiredHandler = () => void;
let sessionExpiredHandler: SessionExpiredHandler | null = null;

/**
 * Registered by <SessionWatcher>. Called when an account request answers 401, which means the
 * session cookie is gone or expired. The /auth/* endpoints are left out: there a 401 is an
 * ordinary answer (wrong password, MFA login window over), not a lost session.
 */
export function setSessionExpiredHandler(h: SessionExpiredHandler | null) {
  sessionExpiredHandler = h;
}

function isAuthEndpoint(path: string) {
  return path.startsWith("/api/v1/auth/");
}

/* --------------------------------------------------------------- request */

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | undefined>;
  signal?: AbortSignal;
  /** Extra headers. Kept when the request is repeated after a step-up (e.g. Idempotency-Key). */
  headers?: Record<string, string>;
  /** The answer is a file: `data` is a DownloadedFile. Errors still come as Problem Details. */
  file?: boolean;
  /** Skip the automatic step-up dialog (used by the step-up endpoints themselves). */
  noStepUp?: boolean;
}

export interface DownloadedFile {
  blob: Blob;
  /** From Content-Disposition. */
  name: string;
}

export interface ApiResponse<T> {
  status: number;
  data: T;
  /** Seconds until the same request may be repeated (Retry-After header). */
  retryAfter: number | null;
}

export async function request<T>(path: string, opts: RequestOptions = {}, attempt = 0): Promise<ApiResponse<T>> {
  const method = opts.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json, application/problem+json", ...opts.headers };
  const isForm = opts.body instanceof FormData; // the browser writes its Content-Type, with the boundary
  if (opts.body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    const [name, value] = await csrfHeader();
    headers[name] = value;
  }

  let url = path;
  if (opts.query) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(opts.query)) if (v !== undefined) qs.set(k, v);
    url += `?${qs}`;
  }

  const res = await fetch(url, {
    method,
    headers,
    credentials: "include",
    body: isForm ? (opts.body as FormData) : opts.body === undefined ? undefined : JSON.stringify(opts.body),
    signal: opts.signal,
  });

  const retryAfter = Number(res.headers.get("Retry-After")) || null;
  if (res.ok && opts.file) {
    // As a blob, not text: reading it as text would drop the mark that tells Excel it is UTF-8.
    const name = /filename="?([^";]+)/i.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "";
    return { status: res.status, data: { blob: await res.blob(), name } as T, retryAfter };
  }

  const text = await res.text();
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }

  if (res.ok) return { status: res.status, data: data as T, retryAfter };

  const err = new ApiError(res.status, (data as ProblemDetails) ?? { status: res.status });

  if (res.status === 401 && !isAuthEndpoint(path)) sessionExpiredHandler?.();

  // Stale CSRF token: fetch a new one and try once more.
  if (res.status === 403 && attempt === 0 && method !== "GET" && /csrf/i.test(err.code ?? err.message)) {
    resetCsrf();
    return request<T>(path, opts, attempt + 1);
  }

  // Sensitive operation: confirm identity, then repeat.
  if (err.code === "step-up-required" && !opts.noStepUp && stepUpHandler && attempt < 2) {
    const ok = await stepUpHandler(err.problem.method);
    if (ok) return request<T>(path, opts, attempt + 1);
  }

  throw err;
}

export async function api<T>(path: string, opts?: RequestOptions): Promise<T> {
  return (await request<T>(path, opts)).data;
}
