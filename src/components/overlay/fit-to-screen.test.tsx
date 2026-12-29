import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { FitToScreen } from "./fit-to-screen";

/** jsdom has no layout: the text is as tall as 20 lines of its font size. */
function show(screenHeight: number) {
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(screenHeight);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    return parseFloat(getComputedStyle(this).fontSize) * 20;
  });
  const { container } = render(
    <div data-screen style={{ padding: "20px", fontSize: "36px" }}>
      <FitToScreen>texto</FitToScreen>
    </div>,
  );
  return container.querySelector<HTMLElement>("[data-screen] > div")!;
}

it("keeps the size of the source when the alert fits", () => {
  expect(show(800).style.fontSize).toBe("");
});

it("makes a long alert smaller until it fits, but never without end", () => {
  const el = show(540);
  expect(el.offsetHeight).toBeLessThanOrEqual(500);
  expect(parseFloat(el.style.fontSize)).toBeGreaterThan(20);
  expect(parseFloat(show(100).style.fontSize)).toBeGreaterThan(6);
});
