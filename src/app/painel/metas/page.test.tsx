import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Goals } from "@/lib/api/types";
import { creator, goal } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";
import GoalsPage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

let state: Goals;
let sent: unknown;
beforeEach(() => {
  state = { active: null, finished: [] };
  sent = null;
  server.use(
    http.get("*/api/v1/recipients/me", () => HttpResponse.json(creator)),
    http.get("*/api/v1/recipients/me/goals", () => HttpResponse.json(state)),
    http.post("*/api/v1/recipients/me/goals", async ({ request }) => {
      sent = await request.json();
      state = { ...state, active: goal() };
      return HttpResponse.json(goal(), { status: 201 });
    }),
    http.put("*/api/v1/recipients/me/goals/g1", async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json(goal());
    }),
  );
});

describe("GoalsPage", () => {
  it("creates a goal that starts now without sending a date", async () => {
    const { user } = renderWithClient(<GoalsPage />);
    await user.type(await screen.findByLabelText("Nome da meta"), "Microfone novo");
    await user.type(screen.getByLabelText("Valor da meta"), "50000");
    await user.click(screen.getByRole("button", { name: "Criar meta" }));
    expect(await screen.findByRole("progressbar", { name: "Microfone novo" })).toBeInTheDocument();
    expect(sent).toEqual({ title: "Microfone novo", targetAmount: "500.00" });
  });

  it("shows the backend's messages on the fields", async () => {
    server.use(http.post("*/api/v1/recipients/me/goals", () => problem(400, "validation-error", { fieldErrors: { title: "Dê um nome para a meta.", endsAt: "A data de fim precisa ser no futuro." } })));
    const { user } = renderWithClient(<GoalsPage />);
    await user.click(await screen.findByRole("button", { name: "Criar meta" }));
    expect(await screen.findByText("Dê um nome para a meta.")).toBeInTheDocument();
    expect(screen.getByText("A data de fim precisa ser no futuro.")).toBeInTheDocument();
  });

  it("edits sending every field, with the untouched dates exactly as they came", async () => {
    state = { active: goal({ endsAt: "2027-01-10T18:00:45.5Z" }), finished: [] };
    const { user } = renderWithClient(<GoalsPage />);
    await user.click(await screen.findByRole("button", { name: "Editar meta" }));
    const title = screen.getByLabelText("Nome da meta");
    await user.clear(title);
    await user.type(title, "Cadeira");
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(sent).toEqual({ title: "Cadeira", targetAmount: "500.00", startsAt: "2026-12-20T12:00:30.123Z", endsAt: "2027-01-10T18:00:45.5Z" }));
    expect(await screen.findByRole("button", { name: "Editar meta" })).toBeInTheDocument();
  });

  it("removes the end date by leaving it out", async () => {
    state = { active: goal({ endsAt: "2027-01-10T18:00:00Z" }), finished: [] };
    const { user } = renderWithClient(<GoalsPage />);
    await user.click(await screen.findByRole("button", { name: "Editar meta" }));
    fireEvent.change(screen.getByLabelText("Termina em (opcional)"), { target: { value: "" } });
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(sent).toMatchObject({ title: "Microfone novo" }));
    expect(sent).not.toHaveProperty("endsAt");
  });

  it("asks before finishing, then lists the goal among the previous ones", async () => {
    state = { active: goal(), finished: [] };
    server.use(
      http.post("*/api/v1/recipients/me/goals/g1/finish", () => {
        const done = goal({ status: "FINISHED", finishedAt: "2026-12-27T12:00:00Z" });
        state = { active: null, finished: [done] };
        return HttpResponse.json(done);
      }),
    );
    const { user } = renderWithClient(<GoalsPage />);
    await user.click(await screen.findByRole("button", { name: "Encerrar meta" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Encerrar meta" }));
    expect(await screen.findByText("Metas anteriores")).toBeInTheDocument();
    expect(screen.getByText(/^Encerrada em/)).toBeInTheDocument();
    expect(screen.getByText("Você não tem uma meta ativa.")).toBeInTheDocument();
  });

  it("shows the goal created in another tab", async () => {
    server.use(
      http.post("*/api/v1/recipients/me/goals", () => {
        state = { active: goal({ title: "De outra aba" }), finished: [] };
        return problem(409, "goal-already-active");
      }),
    );
    const { user } = renderWithClient(<GoalsPage />);
    await user.click(await screen.findByRole("button", { name: "Criar meta" }));
    expect(await screen.findByRole("progressbar", { name: "De outra aba" })).toBeInTheDocument();
  });
});
