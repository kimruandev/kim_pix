import { describe, expect, it } from "vitest";
import { copyFormRules } from "@/lib/texts/t";
import { formatBRL, formatDate, formatDateTime, maskCpfOrCnpj, maskDocument, maskPixKey, onlyDigits, toMoney, toNumber, maskMoney } from "./format";

describe("toNumber", () => {
  it.each([
    [null, 0],
    [undefined, 0],
    ["", 0],
    ["20.00", 20],
    ["1,5", 1.5],
    ["1.234,56", 1234.56],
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

describe("maskDocument", () => {
  it("masks a CPF while typing", () => {
    expect(maskDocument("529", "PF", copyFormRules)).toBe("529");
    expect(maskDocument("5299", "PF", copyFormRules)).toBe("529.9");
    expect(maskDocument("52998224725", "PF", copyFormRules)).toBe("529.982.247-25");
  });

  it("drops non-digits and extra digits from a CPF", () => {
    expect(maskDocument("529.982.247-25999", "PF", copyFormRules)).toBe("529.982.247-25");
    expect(maskDocument("abc529x982", "PF", copyFormRules)).toBe("529.982");
  });

  it("masks a numeric CNPJ", () => {
    expect(maskDocument("11222333000181", "PJ", copyFormRules)).toBe("11.222.333/0001-81");
  });

  it("accepts the alphanumeric CNPJ format, uppercased", () => {
    expect(maskDocument("12abc34501de35", "PJ", copyFormRules)).toBe("12.ABC.345/01DE-35");
  });
});

describe("maskCpfOrCnpj", () => {
  it.each([
    ["52998224725", "529.982.247-25"],
    ["529.982.247-251", "52.998.224/7251"],
    ["11222333000181", "11.222.333/0001-81"],
    ["112223330001819999", "11.222.333/0001-81"],
    ["12abc34501de35", "12.ABC.345/01DE-35"],
    ["529 #!", "529"],
    ["", ""],
  ])("%j becomes %j", (typed, shown) => {
    expect(maskCpfOrCnpj(typed, copyFormRules)).toBe(shown);
  });

  it("follows the limits the backend sends", () => {
    const rules = { cpf: { maxLength: 3 }, cnpj: { maxLength: 5 } };
    expect(maskCpfOrCnpj("123", rules)).toBe("123");
    expect(maskCpfOrCnpj("123456789", rules)).toBe("12.345");
  });
});

describe("maskPixKey", () => {
  it.each([
    ["CPF", "52998224725999", "529.982.247-25"],
    ["CNPJ", "12abc34501de3599", "12.ABC.345/01DE-35"],
    ["PHONE", "1", "(1"],
    ["PHONE", "1133334444", "(11) 3333-4444"],
    ["PHONE", "11999998888", "(11) 99999-8888"],
    ["PHONE", "(11) 99999-88887", "(11) 99999-8888"],
    ["PHONE", "(55) 99999-88887", "(55) 99999-8888"], // 55 is also an area code
    ["PHONE", "+5511999998888", "+55 (11) 99999-8888"],
    ["PHONE", "+55 11 99999-88887", "+55 (11) 99999-8888"],
    ["PHONE", "5511999998888", "+55 (11) 99999-8888"],
    ["PHONE", "+", "+"],
    ["PHONE", "(11) ", "(11"],
    ["RANDOM", "123E4567E89B12D3A456426614174000ff", "123e4567-e89b-12d3-a456-426614174000"],
    ["RANDOM", "123e4567-xyz", "123e4567"],
    ["EMAIL", " ana@exemplo.com ", "ana@exemplo.com"],
  ] as const)("%s %j becomes %j", (type, typed, shown) => {
    expect(maskPixKey(typed, type, copyFormRules)).toBe(shown);
  });

  it("stops an e-mail at the backend's limit", () => {
    expect(maskPixKey("ana@exemplo.com", "EMAIL", { ...copyFormRules, pixKeyEmail: { maxLength: 5 } })).toBe("ana@e");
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

describe("maskMoney", () => {
  it.each([
    ["", ""],
    ["0,0", ""],
    ["5", "0,05"],
    ["1250", "12,50"],
    ["5.00", "5,00"],
    ["500000", "5.000,00"],
    ["5000001", "5.000,00"],
  ])("%s -> %s", (raw, masked) => expect(maskMoney(raw, "5000.00")).toBe(masked));
});
