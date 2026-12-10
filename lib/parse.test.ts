import { describe, it, expect } from "vitest";
import { parseViNumber } from "./parse";

describe("parseViNumber", () => {
  it("rỗng -> null", () => expect(parseViNumber("  ")).toBeNull());
  it("số nguyên", () => expect(parseViNumber("12")).toBe(12));
  it("phẩy thập phân", () => expect(parseViNumber("0,5")).toBe(0.5));
  it("chấm ngăn nghìn + phẩy thập phân", () =>
    expect(parseViNumber("1.234,5")).toBe(1234.5));
  it("chấm ngăn nghìn không thập phân", () =>
    expect(parseViNumber("1.234")).toBe(1234));
  it("chấm lẻ coi là thập phân", () => expect(parseViNumber("1.5")).toBe(1.5));
  it("không phải số -> null", () => expect(parseViNumber("abc")).toBeNull());
});
