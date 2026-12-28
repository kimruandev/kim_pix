import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { creator } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { server } from "@/test/server";
import OverlayPage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const url = "https://kimpix.test/overlay/AbCsecret123";

beforeEach(() => {
  document.cookie = "XSRF-TOKEN=t";
  server.use(
    http.get("*/api/v1/recipients/me", () => HttpResponse.json(creator)),
    http.get("*/api/v1/recipients/me/overlay", () =>
      HttpResponse.json({ configured: false, live: false, lastSeenAt: null, secretCreatedAt: null, alertDurationSeconds: 8, defaultAlertDuration: true, platformAlertDurationSeconds: 8, recommendedWidth: 800, recommendedHeight: 600, goalRecommendedWidth: 800, goalRecommendedHeight: 150 }),
    ),
    http.post("*/api/v1/recipients/me/overlay/secret", () => HttpResponse.json({ overlayUrl: url })),
  );
});

describe("OverlayPage", () => {
  it("hides the end of the URL and copies it whole", async () => {
    const { user } = renderWithClient(<OverlayPage />);
    await user.click(await screen.findByRole("button", { name: "Gerar URL do overlay" }));
    expect(await screen.findByText("https://kimpix.test/overlay/***")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("AbCsecret123");
    await user.click(screen.getByRole("button", { name: "Copiar URL" }));
    await waitFor(async () => expect(await navigator.clipboard.readText()).toBe(url));
  });

  it("shows the whole URL when the browser refuses to copy", async () => {
    const { user } = renderWithClient(<OverlayPage />);
    await user.click(await screen.findByRole("button", { name: "Gerar URL do overlay" }));
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("denied"));
    await user.click(await screen.findByRole("button", { name: "Copiar URL" }));
    expect(await screen.findByText(url)).toBeInTheDocument();
  });

  it("gives the goal bar's URL without showing the secret", async () => {
    server.use(http.post("*/api/v1/recipients/me/overlay/secret", () => HttpResponse.json({ overlayUrl: url, goalUrl: `${url}/meta` })));
    const { user } = renderWithClient(<OverlayPage />);
    await user.click(await screen.findByRole("button", { name: "Gerar URL do overlay" }));
    expect(await screen.findByText("https://kimpix.test/overlay/***/meta")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("AbCsecret123");
    await user.click(screen.getAllByRole("button", { name: "Copiar URL" })[1]);
    await waitFor(async () => expect(await navigator.clipboard.readText()).toBe(`${url}/meta`));
  });
});
