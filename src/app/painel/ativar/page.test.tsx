import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it, vi } from "vitest";
import { platform } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { server } from "@/test/server";
import ActivatePage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));

it("enables the activation button only while every checkbox is checked", async () => {
  server.use(
    http.get("*/api/v1/public/platform-info", () => HttpResponse.json(platform)),
    http.get("*/api/v1/recipients/activation", () =>
      HttpResponse.json({ alreadyRecipient: false, canActivate: true, termsVersion: "t1", requirements: [] }),
    ),
  );
  const { user } = renderWithClient(<ActivatePage />);
  const adult = await screen.findByRole("checkbox", { name: /18 anos/ });
  const terms = screen.getByRole("checkbox", { name: /aceito os termos/ });
  const button = screen.getByRole("button", { name: /Ativar minha página/ });

  expect(button).toBeDisabled();
  await user.click(adult);
  expect(button).toBeDisabled();
  await user.click(terms);
  expect(button).toBeEnabled();
  await user.click(adult);
  expect(button).toBeDisabled();
});
