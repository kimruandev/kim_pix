import { describe, expect, it } from "vitest";
import { copyFormRules, currentT } from "@/lib/texts/t";
import * as schemas from "./validation";

const displayNameSchema = schemas.displayNameSchema(currentT(), copyFormRules);
const slugSchema = schemas.slugSchema(currentT(), copyFormRules);
const passwordSchema = schemas.passwordSchema(currentT(), copyFormRules);

describe("limits", () => {
  it("come from the API, in the check and in the message", () => {
    const rules = { ...copyFormRules, password: { minLength: 20, maxLength: 30 } };
    const result = schemas.passwordSchema(currentT(), rules).safeParse("a".repeat(19));
    expect(result.error?.issues[0].message).toContain("20");
  });
});

describe("displayNameSchema (same rule as the API: 3-30, letters, numbers, space, _ . -)", () => {
  it.each(["Ana Live", "João_92", "ana.live-tv", "abc"])("accepts %j", (name) => {
    expect(displayNameSchema.safeParse(name).success).toBe(true);
  });

  it.each(["ab", "a".repeat(31), "Ana  Live", "Ana@Live", "Ana!"])("rejects %j", (name) => {
    expect(displayNameSchema.safeParse(name).success).toBe(false);
  });

  it("trims surrounding spaces", () => {
    expect(displayNameSchema.parse("  Ana Live  ")).toBe("Ana Live");
  });
});

describe("slugSchema (3-30, a-z 0-9 -)", () => {
  it("lowercases before validating", () => {
    expect(slugSchema.parse("Ana-Live")).toBe("ana-live");
  });

  it.each(["ana-live", "abc", "a1-b2", "x".repeat(30)])("accepts %j", (slug) => {
    expect(slugSchema.safeParse(slug).success).toBe(true);
  });

  it.each(["ab", "x".repeat(31), "ana_live", "ana live", "ana.live", "ção", "-ana", "ana-", "ana--live"])("rejects %j", (slug) => {
    expect(slugSchema.safeParse(slug).success).toBe(false);
  });
});

describe("passwordSchema (10-64 characters)", () => {
  it("requires at least 10 characters", () => {
    expect(passwordSchema.safeParse("a".repeat(9)).success).toBe(false);
    expect(passwordSchema.safeParse("a".repeat(10)).success).toBe(true);
  });

  it("allows at most 64 characters", () => {
    expect(passwordSchema.safeParse("a".repeat(64)).success).toBe(true);
    expect(passwordSchema.safeParse("a".repeat(65)).success).toBe(false);
  });
});
