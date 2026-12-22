import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VerificationReminder } from "@/components/account/verification-reminder";
import type { PayoutsResponse } from "@/lib/api/types";
import { creator, voice } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";
import VoicesPage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

describe("VoicesPage", () => {
  const voices = [
    { ...voice("v-ana", { name: "Ana" }), enabled: true },
    { ...voice("v-robo", { name: "Robô", category: "CHARACTER", minAmount: "15.00" }), enabled: false },
  ];
  let sent: unknown;
  beforeEach(() => {
    document.cookie = "XSRF-TOKEN=t";
    server.use(
      http.get("*/api/v1/recipients/me", () => HttpResponse.json(creator)),
      http.get("*/api/v1/recipients/me/voices", () => HttpResponse.json(voices)),
      http.put("*/api/v1/recipients/me/voices", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(voices.map((v) => ({ ...v, enabled: true })));
      }),
    );
  });

  it("saves the enabled voices", async () => {
    const { user } = renderWithClient(<VoicesPage />);
    await user.click(await screen.findByRole("checkbox", { name: /Robô/ }));
    await user.click(screen.getByRole("button", { name: "Salvar vozes" }));
    await waitFor(() => expect(sent).toEqual({ enabledVoiceIds: ["v-ana", "v-robo"] }));
  });

  it("shows the backend's refusal when every voice is turned off", async () => {
    server.use(
      http.put("*/api/v1/recipients/me/voices", () =>
        problem(400, "validation-error", { fieldErrors: { enabledVoiceIds: "Deixe pelo menos uma voz na sua página." } }),
      ),
    );
    const { user } = renderWithClient(<VoicesPage />);
    await user.click(await screen.findByRole("checkbox", { name: /Ana/ }));
    await user.click(screen.getByRole("button", { name: "Salvar vozes" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Deixe pelo menos uma voz na sua página.");
  });
});

describe("VerificationReminder", () => {
  const withReminder = (verificationReminder: PayoutsResponse["verificationReminder"]) =>
    server.use(http.get("*/api/v1/recipients/me/payouts", () => HttpResponse.json({ verificationReminder })));

  it("is a note or an alert, as the backend says", async () => {
    withReminder({ deadline: "2027-02-01T12:00:00Z", daysLeft: 40, level: "NORMAL" });
    const { unmount } = renderWithClient(<VerificationReminder />);
    expect(await screen.findByRole("note")).toHaveTextContent("as doações voltam aos doadores");
    unmount();
    withReminder({ deadline: "2027-01-01T12:00:00Z", daysLeft: 3, level: "URGENT" });
    renderWithClient(<VerificationReminder />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Faltam 3 dias.");
  });

  it("shows nothing when the backend sends no reminder", async () => {
    withReminder(null);
    const { client, container } = renderWithClient(<VerificationReminder />);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(container).toBeEmptyDOMElement();
  });
});
