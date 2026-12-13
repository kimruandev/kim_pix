import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { CSRF_TOKEN, server } from "@/test/server";
import { auth, publicApi } from "./endpoints";

const me = {
  id: "00000000-0000-0000-0000-000000000001",
  createdAt: "2026-12-01T00:00:00Z",
  displayName: "Ana Live",
  email: "ana@example.com",
  emailVerified: true,
  hasPassword: true,
  mfaMethod: null,
  role: "USER",
};

describe("auth.login", () => {
  it("returns the account when the login is complete (200)", async () => {
    server.use(http.post("*/api/v1/auth/login", () => HttpResponse.json(me)));
    await expect(auth.login({ email: "ana@example.com", password: "x" })).resolves.toEqual({ kind: "done", me });
  });

  it("returns the MFA challenge when a code is still needed (202)", async () => {
    server.use(
      http.post("*/api/v1/auth/login", () => HttpResponse.json({ mfaRequired: true, method: "EMAIL_OTP" }, { status: 202 })),
    );
    await expect(auth.login({ email: "ana@example.com", password: "x" })).resolves.toEqual({
      kind: "mfa",
      challenge: { mfaRequired: true, method: "EMAIL_OTP" },
    });
  });

  it("fetches a new CSRF token after login, because the server rotates it", async () => {
    let csrfCalls = 0;
    server.use(
      http.get("*/api/v1/auth/csrf", () => {
        csrfCalls++;
        return HttpResponse.json({ headerName: "X-XSRF-TOKEN", token: CSRF_TOKEN });
      }),
      http.post("*/api/v1/auth/login", () => HttpResponse.json(me)),
      http.post("*/api/v1/auth/logout", () => new HttpResponse(null, { status: 204 })),
    );
    await auth.login({ email: "ana@example.com", password: "x" });
    await auth.logout();
    expect(csrfCalls).toBe(2);
  });
});

describe("publicApi.recipient", () => {
  it("encodes the slug in the path", async () => {
    let path = "";
    server.use(
      http.get("*/api/v1/public/recipients/:slug", ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json({ slug: "ana-live" });
      }),
    );
    await publicApi.recipient("ana live/../x");
    expect(path).toBe("/api/v1/public/recipients/ana%20live%2F..%2Fx");
  });
});
