import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { axisTop } from "@/components/reports/timeline";
import type { CreatorReport } from "@/lib/api/types";
import { creator, report } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";
import ReportsPage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

let answer: CreatorReport;
let asked: string[];
beforeEach(() => {
  answer = report();
  asked = [];
  // 01:00 in UTC on the 28th is still the 27th in Brasília.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-28T01:00:00Z") });
  server.use(
    http.get("*/api/v1/recipients/me", () => HttpResponse.json(creator)),
    http.get("*/api/v1/recipients/me/report", ({ request }) => {
      asked.push(new URL(request.url).search);
      return HttpResponse.json(answer);
    }),
  );
  return () => vi.useRealTimers();
});

describe("ReportsPage", () => {
  it("lets the backend pick the period, and shows its days and numbers as they came", async () => {
    renderWithClient(<ReportsPage />);
    expect(await screen.findByText("Seu melhor horário: domingo, 21h.")).toBeInTheDocument();
    expect(asked).toEqual([""]);
    expect(screen.getByLabelText("De")).toHaveValue("2026-12-26");
    expect(screen.getByLabelText("Até")).toHaveValue("2026-12-27");
    expect(screen.getByRole("button", { name: "Dia", pressed: true })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "27/12/2026" })).toBeInTheDocument();
    expect(screen.getByText(/20,00 ou mais/)).toBeInTheDocument();
    expect(screen.getByText("Bia")).toBeInTheDocument();
  });

  it("asks for a preset by the day in Brasília, then for another grouping", async () => {
    const { user } = renderWithClient(<ReportsPage />);
    await user.click(await screen.findByRole("button", { name: "Últimos 7 dias" }));
    await waitFor(() => expect(asked.at(-1)).toBe("?from=2026-12-21"));
    await user.click(await screen.findByRole("button", { name: "Semana" }));
    await waitFor(() => expect(asked.at(-1)).toBe("?from=2026-12-21&groupBy=WEEK"));
    await user.click(screen.getByRole("button", { name: "Este ano" }));
    await waitFor(() => expect(asked.at(-1)).toBe("?from=2026-01-01"));
  });

  it("shows the backend's message on the date", async () => {
    renderWithClient(<ReportsPage />);
    await screen.findByText(/Seu melhor horário/);
    server.use(http.get("*/api/v1/recipients/me/report", () => problem(400, "validation-error", { fieldErrors: { from: "Escolha uma data antes." } })));
    fireEvent.change(screen.getByLabelText("De"), { target: { value: "2027-01-05" } });
    expect(await screen.findByText("Escolha uma data antes.")).toBeInTheDocument();
    expect(screen.getByLabelText("De")).toHaveValue("2027-01-05");
    expect(screen.getByLabelText("Até")).toHaveValue("2026-12-27");
  });

  it("reads the chart by keyboard", async () => {
    const { user } = renderWithClient(<ReportsPage />);
    const chart = await screen.findByRole("slider", { name: "Ao longo do tempo" });
    chart.focus();
    expect(chart).toHaveAttribute("aria-valuetext", expect.stringMatching(/27\/12\/2026: R\$\s20,00/));
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(chart).toHaveAttribute("aria-valuetext", expect.stringMatching(/26\/12\/2026: R\$\s0,00/));
  });

  it("shows no charts for a period without donations", async () => {
    answer = report({ bestTime: null, topDonors: [], totals: { ...report().totals, donations: 0 } });
    renderWithClient(<ReportsPage />);
    expect(await screen.findByText("Nenhuma doação neste período.")).toBeInTheDocument();
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  });

  it("strengthens each hour by its share of the best one", async () => {
    renderWithClient(<ReportsPage />);
    const sunday = (await screen.findByRole("rowheader", { name: "domingo" })).closest("tr")!;
    const cells = within(sunday).getAllByRole("cell");
    expect(cells).toHaveLength(24);
    fireEvent.pointerEnter(cells[21]);
    expect(screen.getByText(/domingo, 21h · Doações: 1/)).toBeInTheDocument();
  });
});

it.each([[0, 1], [7, 10], [20, 20], [130, 200], [410, 500]])("axisTop(%s) is %s", (largest, top) => expect(axisTop(largest)).toBe(top));
