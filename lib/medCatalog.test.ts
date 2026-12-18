import { describe, expect, it } from "vitest";
import {
  normalizeSearch,
  parseRxTermsResponse,
  searchLocalMeds,
} from "./medCatalog";

describe("medCatalog (từ điển thuốc VN + RxTerms)", () => {
  it("chuẩn hóa tìm kiếm không dấu tiếng Việt", () => {
    expect(normalizeSearch("Sắt III hydroxyl")).toBe("sat iii hydroxyl");
    expect(normalizeSearch("Đau đầu  500mg")).toBe("dau dau 500mg");
  });

  it("ưu tiên thuốc đã nhập trong nhà trước từ điển và chống trùng", () => {
    const res = searchLocalMeds("amlo", ["Amlodipine 5mg", "Amlodipine Nhà Tôi 5mg"]);
    expect(res[0]).toEqual({ label: "Amlodipine 5mg", source: "family" });
    expect(res[1]).toEqual({ label: "Amlodipine Nhà Tôi 5mg", source: "family" });
    // Không lặp lại Amlodipine 5mg từ catalog
    expect(res.filter((x) => x.label.toLowerCase() === "amlodipine 5mg")).toHaveLength(1);
    expect(res.some((x) => x.label === "Amlodipine 10mg" && x.source === "catalog")).toBe(true);
  });

  it("tìm được thuốc tiếng Việt khi gõ không dấu", () => {
    const res = searchLocalMeds("sat");
    expect(res.some((x) => x.label.includes("POLYHEMA"))).toBe(true);
  });

  it("chuẩn hóa kết quả Tall-Man của NLM RxTerms", () => {
    const mock = [
      2,
      ["levETIRAcetam (Oral Pill)", "levETIRAcetam XR (Oral Pill)"],
      {
        STRENGTHS_AND_FORMS: [
          ["  250 mg Tab", "  500 mg Tab", "1,000 mg Tab"],
          ["  500 mg 24 HR XR Tab"],
        ],
      },
      [],
    ];
    const parsed = parseRxTermsResponse(mock, 6);
    expect(parsed).toEqual([
      { label: "Levetiracetam 250mg", source: "rxnorm" },
      { label: "Levetiracetam 500mg", source: "rxnorm" },
      { label: "Levetiracetam 1000mg", source: "rxnorm" },
      { label: "Levetiracetam XR 500mg", source: "rxnorm" },
    ]);
  });
});
