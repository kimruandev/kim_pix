import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VerificationReminder } from "@/components/account/verification-reminder";
import { creator, voice } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { server } from "@/test/server";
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

  it("does not let every voice be turned off", async () => {
    const { user } = renderWithClient(<VoicesPage />);
    await user.click(await screen.findByRole("checkbox", { name: /Ana/ }));
    expect(screen.getByText(/pelo menos uma voz ligada/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar vozes" })).toBeDisabled();
  });
});

describe("VerificationReminder", () => {
  const inDays = (n: number) => new Date(Date.now() + n * 86_400_000 - 60_000).toISOString();
  const withDeadline = (verificationDeadline: string | null) =>
    server.use(http.get("*/api/v1/recipients/me/payouts", () => HttpResponse.json({ verificationDeadline })));

  it("is a note while there is time and an alert near the deadline", async () => {
    withDeadline(inDays(40));
    const { unmount } = renderWithClient(<VerificationReminder />);
    expect(await screen.findByRole("note")).toHaveTextContent("as doações voltam aos doadores");
    unmount();
    withDeadline(inDays(3));
    renderWithClient(<VerificationReminder />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Faltam 3 dias.");
  });

  it("shows nothing without a deadline", async () => {
    withDeadline(null);
    const { client, container } = renderWithClient(<VerificationReminder />);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(container).toBeEmptyDOMElement();
  });
});
