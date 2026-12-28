import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { RankingCard } from "@/components/account/ranking-preference";
import type { PublicRankingResponse } from "@/lib/api/types";
import { account } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";
import { DonorRanking } from "./donor-ranking";

describe("DonorRanking", () => {
  it("starts on the backend's period, keeps its order and asks for another one", async () => {
    const asked: (string | null)[] = [];
    server.use(
      http.get("*/api/v1/public/recipients/ana/ranking", ({ request }) => {
        const period = new URL(request.url).searchParams.get("period");
        asked.push(period);
        const donors = period ? [] : [{ position: 1, displayName: "Bia", amount: "10.00" }, { position: 2, displayName: "Caio", amount: "90.00" }];
        return HttpResponse.json({ period: period ?? "MONTH", startsAt: null, donors, viewer: "SIGNED_OUT" });
      }),
    );
    const { user } = renderWithClient(<DonorRanking slug="ana" me={null} anonymous />);
    expect(await screen.findByRole("button", { name: "Mês", pressed: true })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((i) => i.textContent?.replace(/\s/g, " "))).toEqual(["1BiaR$ 10,00", "2CaioR$ 90,00"]);
    await user.click(screen.getByRole("button", { name: "Semana" }));
    expect(await screen.findByText("Ninguém no ranking deste período ainda.")).toBeInTheDocument();
    expect(asked).toEqual([null, "WEEK"]);
  });

  it.each<[PublicRankingResponse["viewer"], boolean, RegExp]>([
    ["SIGNED_OUT", true, /Entre na sua conta/],
    ["OWN_PAGE", true, /Esta é a sua página/],
    ["HIDDEN", false, /Você escolheu não aparecer/],
    ["EMAIL_UNCONFIRMED", false, /Confirme seu e-mail/],
    ["ELIGIBLE", true, /Sem nome/],
    ["ELIGIBLE", false, /nome da sua conta: Ana/],
  ])("explains the ranking to %s (anonymous: %s) as the backend answers", async (viewer, anonymous, text) => {
    server.use(http.get("*/api/v1/public/recipients/ana/ranking", () => HttpResponse.json({ period: "MONTH", startsAt: null, donors: [], viewer })));
    renderWithClient(<DonorRanking slug="ana" me={account} anonymous={anonymous} />);
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it("does not appear while the backend has no ranking", async () => {
    let asked = false;
    server.use(http.get("*/api/v1/public/recipients/ana/ranking", () => ((asked = true), problem(404, "not-found"))));
    const { container } = renderWithClient(<DonorRanking slug="ana" me={null} anonymous />);
    await waitFor(() => expect(asked).toBe(true));
    expect(container).toBeEmptyDOMElement();
  });
});

describe("RankingCard", () => {
  it("takes the account out of the rankings", async () => {
    let sent: unknown;
    server.use(http.put("*/api/v1/me/ranking", async ({ request }) => ((sent = await request.json()), HttpResponse.json({ ...account, showInRankings: false }))));
    const { user, client } = renderWithClient(<RankingCard me={account} />);
    await user.click(screen.getByRole("checkbox", { name: "Aparecer nos rankings dos criadores" }));
    await waitFor(() => expect(client.getQueryData(["me"])).toMatchObject({ showInRankings: false }));
    expect(sent).toEqual({ showInRankings: false });
  });
});
