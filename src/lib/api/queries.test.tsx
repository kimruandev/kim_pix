import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { problem, server } from "@/test/server";
import { useMe, useRecipientMe } from "./queries";

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("useMe", () => {
  it("returns the account when there is a session", async () => {
    server.use(http.get("*/api/v1/me", () => HttpResponse.json({ displayName: "Ana" })));
    const { result } = renderHook(() => useMe(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ displayName: "Ana" });
  });

  it("returns null instead of an error when signed out (401)", async () => {
    server.use(http.get("*/api/v1/me", () => problem(401, "unauthorized")));
    const { result } = renderHook(() => useMe(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("still reports other errors", async () => {
    server.use(http.get("*/api/v1/me", () => problem(500, "internal")));
    const { result } = renderHook(() => useMe(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe("useRecipientMe", () => {
  it("returns null when the account is not a creator (404 not-a-recipient)", async () => {
    server.use(http.get("*/api/v1/recipients/me", () => problem(404, "not-a-recipient")));
    const { result } = renderHook(() => useRecipientMe(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("does not call the API when disabled", () => {
    const { result } = renderHook(() => useRecipientMe(false), { wrapper: wrapper() });
    expect(result.current.fetchStatus).toBe("idle");
  });
});
