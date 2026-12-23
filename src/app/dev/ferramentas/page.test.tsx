import { screen } from "@testing-library/react";
import { http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";
import TestToolsPage from "./page";

beforeEach(() => {
  document.cookie = "XSRF-TOKEN=t";
});

describe("TestToolsPage", () => {
  it.each([
    [409, "pix-key-already-registered", "key", "Chave", "Esta chave já está cadastrada com outro documento."],
    [400, "pix-key-document-mismatch", "ownerDocument", "CPF ou CNPJ do dono", "Informe o mesmo documento nos dois campos."],
  ])("shows %i %s next to its field", async (status, code, field, label, message) => {
    server.use(http.post("*/dev/pix/keys", () => problem(status, code, { detail: message, fieldErrors: { [field]: message } })));
    const { user } = renderWithClient(<TestToolsPage />);
    await user.type(screen.getByLabelText("Chave"), "ana@example.com");
    await user.type(screen.getByLabelText("CPF ou CNPJ do dono"), "52998224725");
    await user.click(screen.getByRole("button", { name: "Cadastrar chave" }));
    const alert = await screen.findByRole("alert"); // only once: not repeated in the general box
    expect(alert).toHaveTextContent(message);
    expect(alert.parentElement).toContainElement(screen.getByLabelText(label));
  });
});
