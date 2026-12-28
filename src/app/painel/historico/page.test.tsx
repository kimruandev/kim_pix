import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { creator, received } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";
import HistoryPage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const page = (donations = [received()], nextCursor: string | null = null) => ({
  from: "2026-11-28",
  to: "2026-12-27",
  count: 2,
  raisedAmount: "30.00",
  netAmount: "29.10",
  donations,
  nextCursor,
});

let asked: string[];
beforeEach(() => {
  asked = [];
  server.use(
    http.get("*/api/v1/recipients/me", () => HttpResponse.json(creator)),
    http.get("*/api/v1/recipients/me/donations", ({ request }) => {
      const url = new URL(request.url);
      asked.push(url.search);
      return HttpResponse.json(url.searchParams.get("cursor") ? page([received({ id: "d2", donorName: "Caio" })]) : page([received()], "c1"));
    }),
  );
});

describe("HistoryPage", () => {
  it("shows the totals of the whole filter and the next page with the same filters", async () => {
    const { user } = renderWithClient(<HistoryPage />);
    expect(await screen.findByText(/^2 doações, R\$\s30,00 arrecadados$/)).toBeInTheDocument();
    expect(screen.getByText(/27\/12\/2026, 22:30/)).toBeInTheDocument(); // Brasília
    await user.selectOptions(screen.getByLabelText("Situação"), "Pagas");
    await waitFor(() => expect(asked.at(-1)).toBe("?status=PAID"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Ver mais" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Ver mais" }));
    expect(await screen.findByText("Caio")).toBeInTheDocument();
    expect(screen.getByText("Bia")).toBeInTheDocument();
    expect(asked.at(-1)).toBe("?status=PAID&cursor=c1");
    expect(screen.queryByRole("button", { name: "Ver mais" })).not.toBeInTheDocument();
  });

  it("sends amounts and search in the API's format, and clears them", async () => {
    const { user } = renderWithClient(<HistoryPage />);
    await screen.findByText("Bia");
    await user.type(screen.getByLabelText("Valor mínimo"), "1050");
    await user.type(screen.getByLabelText("Buscar por nome ou mensagem"), " live ");
    await waitFor(() => expect(asked.at(-1)).toBe("?minAmount=10.50&search=live"));
    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(screen.getByLabelText("Valor mínimo")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Limpar filtros" })).toBeDisabled();
  });

  it("tells a full refund from a partial one", async () => {
    server.use(
      http.get("*/api/v1/recipients/me/donations", () =>
        HttpResponse.json(page([received({ status: "REFUNDED", refundedAmount: "10.00" }), received({ id: "d2", refundedAmount: "2.00", recordedAudio: true })])),
      ),
    );
    renderWithClient(<HistoryPage />);
    expect(await screen.findByText("Devolvida")).toBeInTheDocument();
    expect(screen.getByText(/R\$\s2,00 devolvidos/)).toBeInTheDocument();
    expect(screen.getByText("Com áudio gravado")).toBeInTheDocument();
  });

  it("shows the backend's message on the filter", async () => {
    server.use(http.get("*/api/v1/recipients/me/donations", () => problem(400, "validation-error", { fieldErrors: { maxAmount: "Use um valor maior." } })));
    renderWithClient(<HistoryPage />);
    expect(await screen.findAllByText("Use um valor maior.")).toHaveLength(1);
  });

  it("downloads the file with the filters and the backend's name, or shows why not", async () => {
    let query = "";
    server.use(
      http.get("*/api/v1/recipients/me/donations/export", ({ request }) => {
        query = new URL(request.url).search;
        return new HttpResponse("Data;Doador", { headers: { "Content-Type": "text/csv", "Content-Disposition": 'attachment; filename="doacoes.csv"' } });
      }),
    );
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    let name = "";
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download;
    });
    const { user } = renderWithClient(<HistoryPage />);
    await user.selectOptions(await screen.findByLabelText("Situação"), "Devolvidas");
    await user.click(screen.getByRole("button", { name: "Baixar planilha" }));
    await waitFor(() => expect(name).toBe("doacoes.csv"));
    expect(query).toBe("?status=REFUNDED");

    server.use(http.get("*/api/v1/recipients/me/donations/export", () => problem(400, "export-too-large", { detail: "Escolha um período menor." })));
    await user.click(screen.getByRole("button", { name: "Baixar planilha" }));
    expect(await screen.findByText("Escolha um período menor.")).toBeInTheDocument();
    expect(screen.getByText("Bia")).toBeInTheDocument();
  });
});
