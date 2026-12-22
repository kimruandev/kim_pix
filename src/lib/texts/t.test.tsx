import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { renderWithClient } from "@/test/render";
import { server } from "@/test/server";
import { ContentProvider, useFormRules, useT } from "./provider";
import { copy, copyFormRules, createT } from "./t";

const t = createT(copy.texts);

describe("texts", () => {
  it("every text in the copy can be read", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = Object.keys(copy.texts).filter((key) => {
      const params = Object.fromEntries([...copy.texts[key].matchAll(/[{<](\w+)/g)].map(([m, name]) => [name, m[0] === "<" ? (c: unknown) => c : 1]));
      t.rich(key as never, params as never);
      return error.mock.calls.length > 0;
    });
    expect(broken).toEqual([]);
    error.mockRestore();
  });

  it("handles plurals", () => {
    const one = t("components.account.verification-reminder.faltam-dias", { daysLeft: 1 });
    const many = t("components.account.verification-reminder.faltam-dias", { daysLeft: 5 });
    expect(many).toContain("5 dias");
    expect(one).not.toContain("dias");
  });

  it("turns tags into components, one per occurrence, and never into HTML", () => {
    const live = createT({ "components.ui.modal.fechar": "<span>{name}</span> mandou <span>{amount}</span>" });
    render(<p>{live.rich("components.ui.modal.fechar", { name: "<b>Ana</b>", amount: "R$ 5", span: [(c) => <i>{c}</i>, (c) => <strong>{c}</strong>] })}</p>);
    expect(screen.getByText("<b>Ana</b>").tagName).toBe("I");
    expect(screen.getByText("R$ 5").tagName).toBe("STRONG");
  });

  it("falls back to UNKNOWN for a code added later by the backend", () => {
    expect(t.code("VerificationFailureReason", "BRAND_NEW")).toBe(copy.texts["enum.VerificationFailureReason.UNKNOWN"]);
    expect(t.code("NoSuchList", "CODE")).toBe("CODE");
  });

  it("survives a parameter this version does not know", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(createT({ "components.ui.modal.fechar": "Fechar {later}" })("components.ui.modal.fechar")).toBe("Fechar ");
    error.mockRestore();
  });
});

describe("ContentProvider", () => {
  function Page() {
    return (
      <p>
        {useT()("components.ui.modal.fechar")} {useFormRules().bio.maxLength}
      </p>
    );
  }
  const page = (
    <ContentProvider>
      <Page />
    </ContentProvider>
  );

  it("replaces the copy with what the API answers", async () => {
    server.use(
      http.get("*/api/v1/public/texts", () => HttpResponse.json({ locale: "pt-BR", version: "x", texts: { "components.ui.modal.fechar": "Sair daqui" } })),
      http.get("*/api/v1/public/form-rules", () => HttpResponse.json({ ...copyFormRules, bio: { maxLength: 7 } })),
    );
    renderWithClient(page);
    expect(await screen.findByText("Sair daqui 7")).toBeInTheDocument();
  });

  it("keeps the copy when the API is down", async () => {
    server.use(http.get("*/api/v1/public/*", () => HttpResponse.error()));
    renderWithClient(page);
    expect(screen.getByText(`Fechar ${copyFormRules.bio.maxLength}`)).toBeInTheDocument();
  });
});
