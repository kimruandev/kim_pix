import { act, screen } from "@testing-library/react";
import { http } from "msw";
import { Toaster } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api/client";
import { qk } from "@/lib/api/queries";
import { problem, server } from "@/test/server";
import { renderWithClient } from "@/test/render";
import { SESSION_EXPIRED_MESSAGE, SessionWatcher } from "./session-watcher";

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: nav.replace, push: vi.fn() }) }));

const me = { id: "u1", displayName: "Ana", email: "ana@example.com", emailVerified: true, mfaMethod: null };

beforeEach(() => {
  nav.replace.mockReset();
  server.use(
    http.get("*/api/v1/recipients/me", () => problem(401, "unauthorized")),
    http.post("*/api/v1/auth/login", () => problem(401, "bad-credentials")),
  );
});

function setup(signedIn: boolean) {
  const r = renderWithClient(
    <>
      <SessionWatcher />
      <Toaster />
    </>,
  );
  if (signedIn) r.client.setQueryData(qk.me, me);
  return r;
}

const call = (path: string, method: "GET" | "POST" = "GET") =>
  act(() => api(path, { method, body: method === "POST" ? {} : undefined }).catch(() => undefined));

describe("SessionWatcher", () => {
  it("sends a signed-in user to the home page when a request answers 401", async () => {
    const { client } = setup(true);
    client.setQueryData(qk.recipient, { slug: "ana" });

    await call("/api/v1/recipients/me");

    expect(nav.replace).toHaveBeenCalledWith("/");
    expect(await screen.findByText(SESSION_EXPIRED_MESSAGE)).toBeInTheDocument();
    expect(client.getQueryData(qk.me)).toBeNull();
    expect(client.getQueryData(qk.recipient)).toBeUndefined();
  });

  it("handles several failing requests only once", async () => {
    setup(true);
    await call("/api/v1/recipients/me");
    await call("/api/v1/recipients/me");
    expect(nav.replace).toHaveBeenCalledTimes(1);
  });

  it("does nothing for a visitor who was never signed in", async () => {
    setup(false);
    await call("/api/v1/recipients/me");
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("ignores 401 from the sign-in endpoints (wrong password is not a lost session)", async () => {
    setup(true);
    await call("/api/v1/auth/login", "POST");
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("stops listening when unmounted", async () => {
    const { unmount, client } = setup(true);
    unmount();
    await call("/api/v1/recipients/me");
    expect(nav.replace).not.toHaveBeenCalled();
    expect(client.getQueryData(qk.me)).toEqual(me);
  });
});
