import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { account, creator, platform } from "@/test/fixtures";
import { renderWithClient } from "@/test/render";
import { problem, server } from "@/test/server";
import PageSettings from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const offer = { youtubeOffered: true, youtubeMaxSeconds: 30, audioMessageOffered: true, audioMessageMaxSeconds: 45, audioMessageApprovalMinutes: 10 };
let patched: unknown;
let terms: unknown;
beforeEach(() => {
  patched = terms = undefined;
  server.use(
    http.get("*/api/v1/me", () => HttpResponse.json(account)),
    http.get("*/api/v1/public/platform-info", () => HttpResponse.json(platform)),
    http.get("*/api/v1/recipients/me", () => HttpResponse.json(creator)),
    http.get("*/api/v1/recipients/me/rules", () => HttpResponse.json({ attachments: offer })),
    http.get("*/api/v1/recipients/me/blocked-terms", () => HttpResponse.json({ terms: ["ex"], commonTermsEnabled: false, commonTerms: ["bobo", "feio"] })),
    http.put("*/api/v1/recipients/me/blocked-terms", async ({ request }) => {
      terms = await request.json();
      return HttpResponse.json({ terms: ["ex"], commonTermsEnabled: true, commonTerms: ["bobo", "feio"] });
    }),
    http.patch("*/api/v1/recipients/me", async ({ request }) => {
      patched = await request.json();
      return HttpResponse.json({ ...creator, ...(patched as object) });
    }),
  );
});

describe("creator page settings", () => {
  it("turns on the common words, keeping the creator's own, and lists them only when asked", async () => {
    const { user } = renderWithClient(<PageSettings />);
    const box = await screen.findByRole("checkbox", { name: /palavrões e ofensas comuns/ });
    expect(screen.queryByText("bobo, feio")).not.toBeInTheDocument();
    await user.click(box);
    await waitFor(() => expect(terms).toEqual({ terms: ["ex"], commonTermsEnabled: true }));
    await waitFor(() => expect(box).toBeChecked());
    await user.click(screen.getByRole("button", { name: "Ver as palavras da lista" }));
    expect(await screen.findByText("bobo, feio")).toBeInTheDocument();
  });

  it("warns before audios are played without approval, then saves the choices", async () => {
    const { user } = renderWithClient(<PageSettings />);
    await user.click(await screen.findByRole("checkbox", { name: "Aceitar áudios gravados" }));
    expect(screen.queryByText(/sem nenhum filtro/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: /Ouvir e aprovar/ }));
    expect(screen.getByText(/sem nenhum filtro/)).toBeInTheDocument();
    const min = screen.getByLabelText("Doação mínima para mandar um áudio");
    await user.clear(min);
    await user.type(min, "12,5");
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(patched).toEqual({ youtubeEnabled: false, youtubeMinAmount: "5.00", audioMessageEnabled: true, audioMessageMinAmount: "12.50", audioMessageNeedsApproval: false }),
    );
  });

  it("hides what the platform does not offer", async () => {
    server.use(http.get("*/api/v1/recipients/me/rules", () => HttpResponse.json({ attachments: { youtubeOffered: true, youtubeMaxSeconds: 30 } })));
    renderWithClient(<PageSettings />);
    expect(await screen.findByRole("checkbox", { name: "Aceitar vídeos do YouTube" })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Aceitar áudios gravados" })).not.toBeInTheDocument();
  });

  it("uploads and removes the image, and shows the backend's refusal", async () => {
    let refuse = true;
    server.use(
      http.put("*/api/v1/recipients/me/avatar", () =>
        refuse ? problem(415, "image-animated", { detail: "Use uma imagem parada." }) : HttpResponse.json({ ...creator, avatarUrl: "/a.jpg" }),
      ),
      http.delete("*/api/v1/recipients/me/avatar", () => HttpResponse.json(creator)),
    );
    const { user } = renderWithClient(<PageSettings />);
    await screen.findByRole("button", { name: "Escolher imagem" });
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    const image = new File(["x"], "a.png", { type: "image/png" });
    await user.upload(input, image);
    expect(await screen.findByText("Use uma imagem parada.")).toBeInTheDocument();
    refuse = false;
    await user.upload(input, image);
    expect(await screen.findByRole("img", { name: "Imagem de Ana" })).toHaveAttribute("src", "/a.jpg");
    await user.click(screen.getByRole("button", { name: "Remover imagem" }));
    await waitFor(() => expect(screen.queryByRole("img", { name: "Imagem de Ana" })).not.toBeInTheDocument());
  });
});
