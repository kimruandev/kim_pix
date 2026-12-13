import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { SlugStatus } from "@/components/dashboard/slug-status";
import { Button } from "./button";
import { CodeInput } from "./code-input";

function ControlledCode({ allowRecovery = false }: { allowRecovery?: boolean }) {
  const [v, setV] = useState("");
  return <CodeInput aria-label="code" value={v} onChange={setV} allowRecovery={allowRecovery} />;
}

describe("CodeInput", () => {
  it("keeps only digits, up to 6", async () => {
    render(<ControlledCode />);
    const input = screen.getByLabelText("code");
    await userEvent.type(input, "12ab3-4567");
    expect(input).toHaveValue("123456");
    expect(input).toHaveAttribute("inputmode", "numeric");
    expect(input).toHaveAttribute("autocomplete", "one-time-code");
  });

  it("accepts recovery codes in lowercase", async () => {
    render(<ControlledCode allowRecovery />);
    const input = screen.getByLabelText("code");
    await userEvent.type(input, "ABCDE-12345");
    expect(input).toHaveValue("abcde-12345");
  });
});

describe("Button", () => {
  it("is disabled and ignores clicks while loading", async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Salvar
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Salvar" });
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("calls onClick when enabled", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Salvar</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("SlugStatus", () => {
  const base = { slug: "ana-live", message: null, reason: null } as const;

  it("renders nothing when hidden", () => {
    const { container } = render(<SlugStatus show={false} checking={false} data={{ ...base, available: true }} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows progress while checking", () => {
    render(<SlugStatus show checking data={undefined} />);
    expect(screen.getByText(/Verificando/)).toBeInTheDocument();
  });

  it("shows the page address when available", () => {
    render(<SlugStatus show checking={false} data={{ ...base, available: true }} />);
    expect(screen.getByText(/kimpix\/doar\/ana-live está disponível/)).toBeInTheDocument();
  });

  it.each([
    ["TAKEN", "Este endereço já está em uso."],
    ["RESERVED", "Este endereço é reservado."],
  ] as const)("explains reason %s", (reason, text) => {
    render(<SlugStatus show checking={false} data={{ ...base, available: false, reason }} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it("prefers the backend's message", () => {
    render(<SlugStatus show checking={false} data={{ ...base, available: false, reason: "TAKEN", message: "Já é seu" }} />);
    expect(screen.getByText("Já é seu")).toBeInTheDocument();
  });
});
