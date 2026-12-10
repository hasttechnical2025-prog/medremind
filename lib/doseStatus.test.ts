import { describe, expect, it } from "vitest";
import { adherenceBadge, buoiLabel } from "./doseStatus";

describe("adherenceBadge", () => {
  it("bỏ lỡ khi status = missed", () => {
    expect(adherenceBadge("missed", "2026-12-10T05:30:00Z", null).label).toBe(
      "Bỏ lỡ",
    );
  });
  it("bỏ lỡ khi không có giờ uống", () => {
    expect(adherenceBadge("taken", "2026-12-10T05:30:00Z", null).label).toBe(
      "Bỏ lỡ",
    );
  });
  it("đúng giờ khi lệch trong ±30 phút", () => {
    const r = adherenceBadge(
      "taken",
      "2026-12-10T05:30:00Z",
      "2026-12-10T05:45:00Z",
    );
    expect(r.label).toBe("Đúng giờ");
    expect(r.kind).toBe("ok");
  });
  it("trễ khi quá 30 phút", () => {
    expect(
      adherenceBadge("taken", "2026-12-10T05:00:00Z", "2026-12-10T05:45:00Z")
        .label,
    ).toBe("Trễ 45 phút");
  });
  it("sớm khi uống trước lịch quá 30 phút", () => {
    expect(
      adherenceBadge("taken", "2026-12-10T05:00:00Z", "2026-12-10T04:20:00Z")
        .label,
    ).toBe("Sớm 40 phút");
  });
});

describe("buoiLabel", () => {
  it("phân buổi theo giờ", () => {
    expect(buoiLabel(7)).toBe("Sáng");
    expect(buoiLabel(12)).toBe("Trưa");
    expect(buoiLabel(15)).toBe("Chiều");
    expect(buoiLabel(20)).toBe("Tối");
  });
});
