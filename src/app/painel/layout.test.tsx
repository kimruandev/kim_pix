import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { problem, server } from "@/test/server";
import { renderWithClient } from "@/test/render";
import DashboardLayout from "./layout";

const nav = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  usePathname: () => "/painel/seguranca",
}));

beforeEach(() => {
  nav.replace.mockReset();
  server.use(http.get("*/api/v1/recipients/me", () => problem(404, "not-a-recipient")));
});

describe("Dashboard without a session", () => {
  it("goes to the sign-in page and comes back later", async () => {
    history.replaceState(null, "", "/painel/saldo");
    server.use(http.get("*/api/v1/me", () => problem(401, "unauthorized")));
    renderWithClient(<DashboardLayout>conteúdo</DashboardLayout>);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/entrar?returnTo=%2Fpainel%2Fsaldo"));
    expect(screen.queryByText("conteúdo")).not.toBeInTheDocument();
  });

  it("stays when signed in", async () => {
    server.use(
      http.get("*/api/v1/me", () =>
        HttpResponse.json({ id: "u1", displayName: "Ana", email: "a@example.com", emailVerified: true, mfaMethod: null }),
      ),
    );
    renderWithClient(<DashboardLayout>conteúdo</DashboardLayout>);
    expect(await screen.findByText("conteúdo")).toBeInTheDocument();
    expect(nav.replace).not.toHaveBeenCalled();
  });
});
