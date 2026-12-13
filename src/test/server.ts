import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

export const CSRF_TOKEN = "test-csrf-token";

/** Default handlers: just the CSRF endpoint, which every POST needs. Tests add the rest with server.use(). */
export const server = setupServer(
  http.get("*/api/v1/auth/csrf", () => HttpResponse.json({ headerName: "X-XSRF-TOKEN", token: CSRF_TOKEN })),
);

/** RFC 9457 Problem Details response, as the KimPix backend sends it. */
export function problem(status: number, code: string, extra: Record<string, unknown> = {}) {
  return HttpResponse.json(
    { type: `https://kimpix.com.br/problems/${code}`, title: code, status, detail: `Erro ${code}`, ...extra },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}
