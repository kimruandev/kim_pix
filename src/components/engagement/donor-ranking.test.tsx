import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { RankingCard } from "@/components/account/ranking-preference";
import type { MeResponse } from "@/lib/api/types";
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
        return HttpResponse.json({ period: period ?? "MONTH", startsAt: null, donors });
      }),
    );
    const { user } = renderWithClient(<DonorRanking slug="ana" me={null} anonymous />);
    expect(await screen.findByRole("button", { name: "Mês", pressed: true })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((i) => i.textContent?.replace(/\s/g, " "))).toEqual(["1BiaR$ 10,00", "2CaioR$ 90,00"]);
    await user.click(screen.getByRole("button", { name: "Semana" }));
    expect(await screen.findByText("Ninguém no ranking deste período ainda.")).toBeInTheDocument();
    expect(asked).toEqual([null, "WEEK"]);
  });

  it.each<[string, MeResponse | null, boolean, RegExp]>([
    ["a visitor", null, true, /Entre na sua conta/],
    ["an unconfirmed e-mail", { ...account, emailVerified: false }, false, /Confirme seu e-mail/],
    ["an empty name", account, true, /Sem nome/],
    ["a donation that counts", account, false, /nome da sua conta: Ana/],
  ])("explains the ranking to %s", async (_, me, anonymous, text) => {
    renderWithClient(<DonorRanking slug="ana" me={me} anonymous={anonymous} />);
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it("promises nothing to someone who left the rankings", async () => {
    renderWithClient(<DonorRanking slug="ana" me={{ ...account, showInRankings: false }} anonymous={false} />);
    await screen.findByText("Maiores doadores");
    expect(screen.queryByText(/nome da sua conta/)).not.toBeInTheDocument();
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
