import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { qk } from "@/lib/api/queries";
import { account } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { server } from "@/test/server";
import { AgeConfirmationCard } from "./age-confirmation";

describe("AgeConfirmationCard", () => {
  it("confirms in the backend and updates the account", async () => {
    const confirmed = { ...account, ageConfirmedAt: "2026-12-21T12:00:00Z" };
    server.use(http.post("*/api/v1/me/age-confirmation", () => HttpResponse.json(confirmed)));
    const { user, client } = renderWithClient(<AgeConfirmationCard confirmedAt={null} />);
    expect(screen.getByText("Pendente")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Confirmo que tenho 18 anos ou mais" }));

    await expect.poll(() => client.getQueryData(qk.me)).toEqual(confirmed);
    expect(localStorage).toHaveLength(0);
  });

  it("shows when it was confirmed, with nothing left to click", () => {
    renderWithClient(<AgeConfirmationCard confirmedAt="2026-12-13T12:00:00Z" />);
    expect(screen.getByText("Confirmada")).toBeInTheDocument();
    expect(screen.getByText(/13 de dezembro de 2026/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("gets focus when the page is opened with #confirmar-idade", () => {
    window.location.hash = "#confirmar-idade";
    renderWithClient(<AgeConfirmationCard confirmedAt={null} />);
    expect(document.activeElement).toHaveAttribute("id", "confirmar-idade");
    window.location.hash = "";
  });
});
