import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it, vi } from "vitest";
import DonationPage from "@/app/doacao/[token]/page";
import { donation, goal, platform } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { server } from "@/test/server";

vi.mock("next/navigation", () => ({ useParams: () => ({ token: "tok-1" }) }));

it("asks for the goal again when the donation is paid", async () => {
  let current = donation();
  let asked = 0;
  server.use(
    http.get("*/api/v1/public/platform-info", () => HttpResponse.json(platform)),
    http.get("*/api/v1/public/donations/tok-1", () => HttpResponse.json(current)),
    http.get("*/api/v1/public/recipients/ana-live/goal", () => (asked++, HttpResponse.json({ goal: goal({ percentage: 27 }) }))),
  );
  renderWithClient(<DonationPage />);
  await screen.findByRole("timer");
  expect(asked).toBe(0);
  current = donation({ status: "PAID", pix: null, paidAt: "2026-12-21T12:01:00Z" });
  expect(await screen.findByText("27%", undefined, { timeout: 4500 })).toBeInTheDocument();
}, 8000);
