import { describe, expect, it } from "vitest";
import { cn, safeReturnTo } from "./utils";

describe("safeReturnTo", () => {
  it("keeps same-site relative paths", () => {
    expect(safeReturnTo("/painel/regras")).toBe("/painel/regras");
    expect(safeReturnTo("/doar/ana-live?x=1")).toBe("/doar/ana-live?x=1");
  });

  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "painel", ""])(
    "rejects %j and falls back to the dashboard",
    (value) => {
      expect(safeReturnTo(value)).toBe("/painel");
    },
  );

  it("uses the given fallback", () => {
    expect(safeReturnTo(null, "/")).toBe("/");
  });
});

describe("cn", () => {
  it("merges Tailwind classes, last one wins", () => {
    expect(cn("px-2 text-sm", "px-4")).toBe("text-sm px-4");
  });

  it("drops falsy values", () => {
    expect(cn("a", false, null, undefined, "b")).toBe("a b");
  });
});
