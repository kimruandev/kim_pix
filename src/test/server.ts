import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

export const CSRF_TOKEN = "test-csrf-token";

/** Default handlers: the CSRF endpoint, which every POST needs, and a creator with no goal or donors. Tests add the rest with server.use(). */
export const server = setupServer(
  http.get("*/api/v1/auth/csrf", () => HttpResponse.json({ headerName: "X-XSRF-TOKEN", token: CSRF_TOKEN })),
  http.get("*/api/v1/public/recipients/:slug/goal", () => HttpResponse.json({ goal: null })),
  http.get("*/api/v1/public/recipients/:slug/ranking", () => HttpResponse.json({ period: "MONTH", startsAt: null, donors: [], viewer: "SIGNED_OUT" })),
);

/** RFC 9457 Problem Details response, as the KimPix backend sends it. */
export function problem(status: number, code: string, extra: Record<string, unknown> = {}) {
  return HttpResponse.json(
    { type: `urn:problem:${code}`, title: code, status, detail: `Erro ${code}`, ...extra },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}
