import { describe, expect, it } from "vitest";
import { computeFee, formatBRL, formatDate, formatDateTime, maskDocument, onlyDigits, toMoney, toNumber } from "./format";

describe("toNumber", () => {
  it.each([
    [null, 0],
    [undefined, 0],
    ["", 0],
    ["20.00", 20],
    ["1,5", 1.5],
    [3, 3],
    ["abc", 0],
    [Number.NaN, 0],
  ])("toNumber(%j) = %d", (input, expected) => {
    expect(toNumber(input as string | number | null | undefined)).toBe(expected);
  });
});

describe("formatBRL", () => {
  it("formats API decimal strings as Brazilian reais", () => {
    expect(formatBRL("20.00")).toMatch(/^R\$\s20,00$/);
    expect(formatBRL(5000)).toMatch(/^R\$\s5\.000,00$/);
  });

  it("treats empty values as zero", () => {
    expect(formatBRL(null)).toMatch(/^R\$\s0,00$/);
  });
});

describe("toMoney", () => {
  it("returns the API money format (2 decimal places)", () => {
    expect(toMoney(2)).toBe("2.00");
    expect(toMoney(10.5)).toBe("10.50");
  });
});

describe("computeFee", () => {
  it("applies the percentage", () => {
    expect(computeFee(10, "3.00", "0.10")).toEqual({ fee: 0.3, net: 9.7 });
  });

  it("applies the minimum fee when the percentage is lower", () => {
    const { fee, net } = computeFee(1, "3.00", "0.10");
    expect(fee).toBe(0.1);
    expect(net).toBeCloseTo(0.9, 10);
  });

  it("rounds half up to the cent", () => {
    // 3% of R$ 11.50 = 0.345. The backend's rounding is not in the contract (see BE-01).
    expect(computeFee(11.5, 3, 0.1).fee).toBe(0.35);
  });

  it("charges nothing for zero or negative amounts", () => {
    expect(computeFee(0, 3, 0.1)).toEqual({ fee: 0, net: 0 });
    expect(computeFee(-5, 3, 0.1)).toEqual({ fee: 0, net: 0 });
  });

  it("never returns a negative net amount", () => {
    expect(computeFee(0.05, 3, 0.1).net).toBe(0);
  });

  it.todo("donor-pays-fee total comes from a backend quote, not from amount + fee (BE-02)");
});

describe("maskDocument", () => {
  it("masks a CPF while typing", () => {
    expect(maskDocument("529", "PF")).toBe("529");
    expect(maskDocument("5299", "PF")).toBe("529.9");
    expect(maskDocument("52998224725", "PF")).toBe("529.982.247-25");
  });

  it("drops non-digits and extra digits from a CPF", () => {
    expect(maskDocument("529.982.247-25999", "PF")).toBe("529.982.247-25");
    expect(maskDocument("abc529x982", "PF")).toBe("529.982");
  });

  it("masks a numeric CNPJ", () => {
    expect(maskDocument("11222333000181", "PJ")).toBe("11.222.333/0001-81");
  });

  it("accepts the alphanumeric CNPJ format, uppercased", () => {
    expect(maskDocument("12abc34501de35", "PJ")).toBe("12.ABC.345/01DE-35");
  });
});

describe("onlyDigits", () => {
  it("keeps only digits", () => {
    expect(onlyDigits("529.982.247-25")).toBe("52998224725");
  });
});

describe("date formatting", () => {
  it("shows a dash for missing dates", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDateTime(undefined)).toBe("—");
  });

  it("formats ISO dates in Portuguese", () => {
    expect(formatDate("2026-12-09T12:00:00Z")).toMatch(/dezembro de 2026/);
  });
});
