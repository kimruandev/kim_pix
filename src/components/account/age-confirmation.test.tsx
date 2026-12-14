import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { confirmAge } from "@/lib/age-confirmation";
import { AgeConfirmationCard } from "./age-confirmation";

describe("AgeConfirmationCard", () => {
  it("is pending until the user confirms by clicking", async () => {
    render(<AgeConfirmationCard userId="u1" />);
    expect(screen.getByText("Pendente")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Confirmo que tenho 18 anos ou mais" }));

    expect(screen.getByText("Confirmada")).toBeInTheDocument();
    expect(screen.getByText(/Você confirmou que tem 18 anos ou mais em/)).toBeInTheDocument();
    expect(localStorage.getItem("kimpix:age-confirmed:u1")).not.toBeNull();
  });

  it("keeps the confirmation per account", () => {
    confirmAge("someone-else");
    render(<AgeConfirmationCard userId="u1" />);
    expect(screen.getByText("Pendente")).toBeInTheDocument();
  });

  it("remembers it across visits, and can be undone", async () => {
    confirmAge("u1", new Date("2026-12-13T12:00:00Z"));
    render(<AgeConfirmationCard userId="u1" />);
    expect(screen.getByText(/13 de dezembro de 2026/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    expect(screen.getByText("Pendente")).toBeInTheDocument();
    expect(localStorage.getItem("kimpix:age-confirmed:u1")).toBeNull();
  });

  it("updates when another tab confirms", () => {
    render(<AgeConfirmationCard userId="u1" />);
    act(() => {
      localStorage.setItem("kimpix:age-confirmed:u1", new Date().toISOString());
      window.dispatchEvent(new StorageEvent("storage", { key: "kimpix:age-confirmed:u1" }));
    });
    expect(screen.getByText("Confirmada")).toBeInTheDocument();
  });

  it("says it is a temporary dev feature", () => {
    render(<AgeConfirmationCard userId="u1" />);
    expect(screen.getByText(/Recurso provisório de desenvolvimento/)).toBeInTheDocument();
  });

  it("gets focus when opened with #confirmar-idade", () => {
    window.location.hash = "#confirmar-idade";
    render(<AgeConfirmationCard userId="u1" />);
    expect(document.activeElement).toHaveAttribute("id", "confirmar-idade");
    window.location.hash = "";
  });
});
