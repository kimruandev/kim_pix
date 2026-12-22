import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { account } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";
import { Hero } from "./hero";

it("offers the sign-up button to visitors", async () => {
  server.use(http.get("*/api/v1/me", () => problem(401, "unauthenticated")));
  renderWithClient(<Hero />);
  expect(await screen.findByRole("link", { name: /Começar grátis/ })).toBeInTheDocument();
});

it("hides the sign-up button from signed-in users", async () => {
  server.use(http.get("*/api/v1/me", () => HttpResponse.json(account)));
  renderWithClient(<Hero />);
  await waitFor(() => expect(screen.queryByRole("link", { name: /Começar grátis/ })).not.toBeInTheDocument());
  expect(screen.getByRole("link", { name: /Saiba mais/ })).toBeInTheDocument();
});
