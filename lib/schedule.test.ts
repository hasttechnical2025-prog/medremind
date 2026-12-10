import { describe, it, expect } from "vitest";
import {
  endDateFor,
  isoDow,
  addDaysISO,
  daysText,
  schedulePreview,
} from "./schedule";

// 2026-12-10 là Thứ Năm (ISO dow 4) — khớp header app "Thứ Năm, 10/12/2026".
describe("isoDow / addDaysISO", () => {
  it("10/12/2026 là Thứ Năm (4)", () => {
    expect(isoDow("2026-12-10")).toBe(4);
  });
  it("14/12/2026 là Thứ Hai (1)", () => {
    expect(isoDow("2026-12-14")).toBe(1);
  });
  it("cộng ngày vượt tháng", () => {
    expect(addDaysISO("2026-12-30", 3)).toBe("2027-01-02");
  });
});

describe("endDateFor", () => {
  it("7 ngày từ 10/12 -> 16/12", () => {
    expect(endDateFor("2026-12-10", { kind: "days", n: 7 })).toBe("2026-12-16");
  });
  it("dùng lâu dài -> null", () => {
    expect(endDateFor("2026-12-10", { kind: "long" })).toBeNull();
  });
  it("chọn ngày kết thúc", () => {
    expect(endDateFor("2026-12-10", { kind: "until", endDate: "2026-12-20" })).toBe(
      "2026-12-20",
    );
  });
});

describe("daysText", () => {
  it("đủ 7 ngày", () => expect(daysText([1, 2, 3, 4, 5, 6, 7])).toBe("mỗi ngày"));
  it("một số thứ", () => expect(daysText([1, 3, 5])).toBe("vào T2, T4, T6"));
});

describe("schedulePreview", () => {
  const times = ["08:00", "20:00"];
  const allDays = [1, 2, 3, 4, 5, 6, 7];

  it("7 ngày, 2 lần/ngày, mọi ngày, trước giờ đầu -> tổng 14", () => {
    const p = schedulePreview({
      startDate: "2026-12-10",
      dur: { kind: "days", n: 7 },
      times,
      days: allDays,
      now: new Date("2026-12-10T00:30:00Z"), // VN 07:30: cả hai giờ còn ở tương lai
    });
    expect(p.endDate).toBe("2026-12-16");
    expect(p.count).toBe(14);
    expect(p.remainingToday).toBe(2);
  });

  it("bắt đầu hôm nay sau giờ uống đầu -> còn 13, hôm nay còn 1", () => {
    const p = schedulePreview({
      startDate: "2026-12-10",
      dur: { kind: "days", n: 7 },
      times,
      days: allDays,
      now: new Date("2026-12-10T06:00:00Z"), // VN 13:00: 08:00 đã qua, 20:00 còn
    });
    expect(p.count).toBe(13);
    expect(p.remainingToday).toBe(1);
  });

  it("dùng lâu dài -> không tính tổng", () => {
    const p = schedulePreview({
      startDate: "2026-12-10",
      dur: { kind: "long" },
      times,
      days: allDays,
      now: new Date("2026-12-10T00:30:00Z"),
    });
    expect(p.endDate).toBeNull();
    expect(p.count).toBeNull();
    expect(p.remainingToday).toBe(2);
  });

  it("chỉ Thứ Hai trong tuần 10..16 -> đúng 1 lần (14/12)", () => {
    const p = schedulePreview({
      startDate: "2026-12-10",
      dur: { kind: "days", n: 7 },
      times: ["08:00"],
      days: [1],
      now: new Date("2026-12-10T00:30:00Z"),
    });
    expect(p.count).toBe(1);
    expect(p.remainingToday).toBeNull(); // hôm nay (Thứ Năm) không nằm trong lịch
  });
});
