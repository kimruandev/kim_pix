import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { CSRF_TOKEN, problem, server } from "@/test/server";
import { api, ApiError, isApiError, request, setSessionExpiredHandler, setStepUpHandler } from "./client";

/** Count calls to the CSRF endpoint while still answering it. */
function countCsrf() {
  const calls = { n: 0 };
  server.use(
    http.get("*/api/v1/auth/csrf", () => {
      calls.n++;
      return HttpResponse.json({ headerName: "X-XSRF-TOKEN", token: CSRF_TOKEN });
    }),
  );
  return calls;
}

describe("request", () => {
  it("returns parsed JSON and the status", async () => {
    server.use(http.get("*/api/v1/me", () => HttpResponse.json({ displayName: "Ana" })));
    await expect(request("/api/v1/me")).resolves.toEqual({ status: 200, data: { displayName: "Ana" } });
  });

  it("returns undefined for 204 No Content", async () => {
    server.use(http.post("*/api/v1/auth/logout", () => new HttpResponse(null, { status: 204 })));
    await expect(api("/api/v1/auth/logout", { method: "POST" })).resolves.toBeUndefined();
  });

  it("sends JSON bodies and encodes query parameters", async () => {
    let seen: { body?: unknown; slug?: string | null } = {};
    server.use(
      http.patch("*/api/v1/me", async ({ request }) => {
        seen.body = await request.json();
        return HttpResponse.json({});
      }),
      http.get("*/api/v1/recipients/slug-availability", ({ request }) => {
        seen.slug = new URL(request.url).searchParams.get("slug");
        return HttpResponse.json({ available: true });
      }),
    );
    await api("/api/v1/me", { method: "PATCH", body: { displayName: "Ana Live" } });
    await api("/api/v1/recipients/slug-availability", { query: { slug: "ana live", skip: undefined } });
    expect(seen).toEqual({ body: { displayName: "Ana Live" }, slug: "ana live" });
  });
});

describe("CSRF", () => {
  it("does not fetch a token for GET requests", async () => {
    const csrf = countCsrf();
    server.use(http.get("*/api/v1/me", () => HttpResponse.json({})));
    await api("/api/v1/me");
    expect(csrf.n).toBe(0);
  });

  it("fetches the token once and sends it on every mutation", async () => {
    const csrf = countCsrf();
    const headers: (string | null)[] = [];
    server.use(
      http.post("*/api/v1/auth/logout", ({ request }) => {
        headers.push(request.headers.get("X-XSRF-TOKEN"));
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await api("/api/v1/auth/logout", { method: "POST" });
    await api("/api/v1/auth/logout", { method: "POST" });
    expect(csrf.n).toBe(1);
    expect(headers).toEqual([CSRF_TOKEN, CSRF_TOKEN]);
  });

  it("prefers the XSRF-TOKEN cookie, which the server rotates on login", async () => {
    document.cookie = "XSRF-TOKEN=rotated-token; path=/";
    let header: string | null = null;
    server.use(
      http.post("*/api/v1/auth/logout", ({ request }) => {
        header = request.headers.get("X-XSRF-TOKEN");
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await api("/api/v1/auth/logout", { method: "POST" });
    expect(header).toBe("rotated-token");
  });

  it("gets a fresh token and retries once when the token is rejected", async () => {
    const csrf = countCsrf();
    let calls = 0;
    server.use(
      http.post("*/api/v1/auth/logout", () => {
        calls++;
        return calls === 1 ? problem(403, "invalid-csrf-token") : new HttpResponse(null, { status: 204 });
      }),
    );
    await api("/api/v1/auth/logout", { method: "POST" });
    expect(calls).toBe(2);
    expect(csrf.n).toBe(2);
  });

  it("does not retry other 403 errors", async () => {
    let calls = 0;
    server.use(
      http.post("*/api/v1/recipients", () => {
        calls++;
        return problem(403, "forbidden");
      }),
    );
    await expect(api("/api/v1/recipients", { method: "POST" })).rejects.toThrow(ApiError);
    expect(calls).toBe(1);
  });
});

describe("Problem Details errors", () => {
  it("takes the code from the last segment of `type`", async () => {
    server.use(http.put("*/api/v1/recipients/me/slug", () => problem(409, "slug-taken")));
    const err = await api("/api/v1/recipients/me/slug", { method: "PUT" }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 409, code: "slug-taken", message: "Erro slug-taken" });
    expect(isApiError(err, "slug-taken")).toBe(true);
    expect(isApiError(err, "other")).toBe(false);
  });

  it.each([
    ["the backend's URN", "urn:problem:step-up-required"],
    ["a URL", "https://kimpix.com.br/problems/step-up-required"],
    ["a URL with a fragment", "https://kimpix.com.br/problems#step-up-required"],
  ])("reads the code from %s", async (_, type) => {
    server.use(http.get("*/api/v1/me", () => HttpResponse.json({ type, status: 403 }, { status: 403 })));
    await expect(api("/api/v1/me")).rejects.toMatchObject({ code: "step-up-required" });
  });

  it("opens the step-up handler for the backend's real 403 (urn:problem:step-up-required)", async () => {
    let calls = 0;
    server.use(
      http.post("*/api/v1/me/mfa/email", () =>
        calls++ === 0
          ? HttpResponse.json(
              { type: "urn:problem:step-up-required", title: "Forbidden", status: 403, method: "EMAIL_OTP" },
              { status: 403, headers: { "Content-Type": "application/problem+json" } },
            )
          : HttpResponse.json({ method: "EMAIL_OTP", enabledAt: "2026-12-13T00:00:00Z", recoveryCodesRemaining: 0 }),
      ),
    );
    const handler = vi.fn().mockResolvedValue(true);
    setStepUpHandler(handler);
    await expect(api("/api/v1/me/mfa/email", { method: "POST" })).resolves.toMatchObject({ method: "EMAIL_OTP" });
    expect(handler).toHaveBeenCalledWith("EMAIL_OTP");
    expect(calls).toBe(2);
  });

  it("prefers an explicit `code` member", async () => {
    server.use(
      http.get("*/api/v1/me", () =>
        HttpResponse.json({ code: "explicit", type: "https://x/problems/from-type", status: 400 }, { status: 400 }),
      ),
    );
    await expect(api("/api/v1/me")).rejects.toMatchObject({ code: "explicit" });
  });

  it("has no code for about:blank problems and uses the title as message", async () => {
    server.use(
      http.get("*/api/v1/me", () => HttpResponse.json({ type: "about:blank", title: "Unauthorized", status: 401 }, { status: 401 })),
    );
    await expect(api("/api/v1/me")).rejects.toMatchObject({ status: 401, code: undefined, message: "Unauthorized" });
  });

  it("reads field errors given as an object or as a list", async () => {
    server.use(
      http.patch("*/api/v1/recipients/me", () =>
        problem(400, "validation", { errors: { minDonationAmount: "Valor fora dos limites" } }),
      ),
      http.post("*/api/v1/auth/register", () =>
        problem(400, "validation", { errors: [{ field: "displayName", message: "Nome em uso" }] }),
      ),
    );
    const a = (await api("/api/v1/recipients/me", { method: "PATCH" }).catch((e) => e)) as ApiError;
    const b = (await api("/api/v1/auth/register", { method: "POST" }).catch((e) => e)) as ApiError;
    expect(a.fieldErrors).toEqual({ minDonationAmount: "Valor fora dos limites" });
    expect(b.fieldErrors).toEqual({ displayName: "Nome em uso" });
  });

  it("keeps a non-JSON error body as the message", async () => {
    server.use(http.get("*/api/v1/me", () => new HttpResponse("Bad Gateway", { status: 502 })));
    await expect(api("/api/v1/me")).rejects.toMatchObject({ status: 502, message: "Bad Gateway" });
  });
});

describe("step-up", () => {
  function sensitiveEndpoint() {
    const state = { calls: 0 };
    server.use(
      http.put("*/api/v1/me/password", () => {
        state.calls++;
        return state.calls === 1
          ? problem(403, "step-up-required", { method: "APP_TOTP" })
          : new HttpResponse(null, { status: 204 });
      }),
    );
    return state;
  }

  it("asks the registered handler and repeats the request when confirmed", async () => {
    const state = sensitiveEndpoint();
    const handler = vi.fn().mockResolvedValue(true);
    setStepUpHandler(handler);
    await api("/api/v1/me/password", { method: "PUT", body: { newPassword: "x".repeat(10) } });
    expect(handler).toHaveBeenCalledWith("APP_TOTP");
    expect(state.calls).toBe(2);
  });

  it("throws step-up-required when the user cancels", async () => {
    const state = sensitiveEndpoint();
    setStepUpHandler(vi.fn().mockResolvedValue(false));
    await expect(api("/api/v1/me/password", { method: "PUT" })).rejects.toMatchObject({ code: "step-up-required" });
    expect(state.calls).toBe(1);
  });

  it("does not open the step-up dialog for the step-up endpoints themselves", async () => {
    sensitiveEndpoint();
    const handler = vi.fn().mockResolvedValue(true);
    setStepUpHandler(handler);
    await expect(api("/api/v1/me/password", { method: "PUT", noStepUp: true })).rejects.toMatchObject({
      code: "step-up-required",
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("throws when no handler is registered", async () => {
    sensitiveEndpoint();
    await expect(api("/api/v1/me/password", { method: "PUT" })).rejects.toMatchObject({ code: "step-up-required" });
  });
});

describe("lost session", () => {
  it("calls the session-expired handler on a 401 from an account endpoint", async () => {
    const handler = vi.fn();
    setSessionExpiredHandler(handler);
    server.use(http.get("*/api/v1/me", () => problem(401, "unauthorized")));
    await expect(api("/api/v1/me")).rejects.toMatchObject({ status: 401 });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("does not call it for /auth endpoints or other errors", async () => {
    const handler = vi.fn();
    setSessionExpiredHandler(handler);
    server.use(
      http.post("*/api/v1/auth/login", () => problem(401, "bad-credentials")),
      http.get("*/api/v1/recipients/me", () => problem(404, "not-a-recipient")),
    );
    await expect(api("/api/v1/auth/login", { method: "POST", body: {} })).rejects.toMatchObject({ status: 401 });
    await expect(api("/api/v1/recipients/me")).rejects.toMatchObject({ status: 404 });
    expect(handler).not.toHaveBeenCalled();
  });
});
