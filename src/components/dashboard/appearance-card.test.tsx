import { fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";
import OverlayPage from "@/app/painel/overlay/page";
import type { AlertAppearance } from "@/lib/api/types";
import { alertAppearance, creator } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const base = { configured: false, live: false, lastSeenAt: null, secretCreatedAt: null, alertDurationSeconds: 8, defaultAlertDuration: true, platformAlertDurationSeconds: 8, recommendedWidth: 800, recommendedHeight: 600, goalRecommendedWidth: 800, goalRecommendedHeight: 150 };
let state: object;
const path = "*/api/v1/recipients/me/overlay/appearance";

beforeEach(() => {
  document.cookie = "XSRF-TOKEN=t";
  state = { ...base, appearance: alertAppearance, defaultAppearance: true };
  server.use(
    http.get("*/api/v1/recipients/me", () => HttpResponse.json(creator)),
    http.get("*/api/v1/recipients/me/overlay", () => HttpResponse.json(state)),
    http.put(path, async ({ request }) => HttpResponse.json((state = { ...base, appearance: (await request.json()) as AlertAppearance, defaultAppearance: false }))),
    http.delete(path, () => HttpResponse.json((state = { ...base, appearance: alertAppearance, defaultAppearance: true }))),
  );
});

it("shows the choices in the preview, saves the whole look and goes back to the default", async () => {
  const { user } = renderWithClient(<OverlayPage />);
  const save = await screen.findByRole("button", { name: "Salvar aparência" });
  expect(save).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Voltar ao padrão" })).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Cor do fundo")).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Grande" }));
  await user.click(screen.getByRole("button", { name: "Com cor" }));
  fireEvent.change(screen.getByLabelText("Cor do fundo"), { target: { value: "#ff0000" } });
  fireEvent.change(screen.getByLabelText("Opacidade do fundo: 80%"), { target: { value: "50" } });
  await user.click(screen.getByRole("checkbox", { name: "Usar as cores do KimPix" }));
  fireEvent.change(screen.getByLabelText("Cor do nome e do valor"), { target: { value: "#00ff00" } });
  await user.click(screen.getByRole("checkbox", { name: "Mostrar o ícone de raio" }));
  expect(screen.getByText("Maria")).toHaveStyle({ color: "#00ff00" });
  expect(screen.queryByTestId("alert-icon")).not.toBeInTheDocument();

  await user.click(save);
  await waitFor(() =>
    expect(state).toMatchObject({ appearance: { textSize: "LARGE", background: "COLOR", backgroundColor: "#FF0000", backgroundOpacity: 50, textColor: "#FFFFFF", highlightColor: "#00FF00", showIcon: false } }),
  );
  await user.click(await screen.findByRole("button", { name: "Voltar ao padrão" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Voltar ao padrão" })).not.toBeInTheDocument());
  expect(screen.getByTestId("alert-icon")).toBeInTheDocument();
});

it("shows the backend's message in the field and keeps the choices", async () => {
  server.use(http.put(path, () => problem(400, "validation-error", { fieldErrors: { textColor: "Escolha outra cor." } })));
  const { user } = renderWithClient(<OverlayPage />);
  await user.click(await screen.findByRole("button", { name: "Pequeno" }));
  await user.click(screen.getByRole("button", { name: "Salvar aparência" }));
  expect(await screen.findByText("Escolha outra cor.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Pequeno" })).toHaveAttribute("aria-pressed", "true");
});

it("hides the card while the backend does not send the appearance", async () => {
  state = base;
  renderWithClient(<OverlayPage />);
  expect(await screen.findByText("Duração do alerta")).toBeInTheDocument();
  expect(screen.queryByText("Aparência do alerta")).not.toBeInTheDocument();
});
