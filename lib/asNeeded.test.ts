import { describe, expect, it } from "vitest";
import { checkDoseSafety, findScheduledIntervalWarnings } from "./asNeeded";

describe("checkDoseSafety (M2 - thuốc dùng khi cần)", () => {
  it("hợp lệ khi chưa có lần uống nào", () => {
    const r = checkDoseSafety({
      takenTimestampsISO: [],
      candidateISO: "2026-12-18T05:00:00.000Z", // 12:00 VN
      maxPerDay: 3,
      minIntervalMinutes: 240,
    });
    expect(r.countToday).toBe(0);
    expect(r.overMax).toBe(false);
    expect(r.tooSoon).toBe(false);
    expect(r.nextAllowedAtISO).toBeNull();
  });

  it("chặn quá liều khi đã đủ max_per_day trong cùng ngày giờ VN (UTC+7)", () => {
    const r = checkDoseSafety({
      takenTimestampsISO: [
        "2026-12-17T18:00:00.000Z", // 01:00 VN ngày 18/12
        "2026-12-18T00:00:00.000Z", // 07:00 VN ngày 18/12
        "2026-12-18T05:00:00.000Z", // 12:00 VN ngày 18/12
      ],
      candidateISO: "2026-12-18T11:00:00.000Z", // 18:00 VN ngày 18/12 (cách 6h, đủ interval)
      maxPerDay: 3,
      minIntervalMinutes: 240,
    });
    expect(r.countToday).toBe(3);
    expect(r.overMax).toBe(true);
    expect(r.tooSoon).toBe(false);
  });

  it("không đếm liều của ngày hôm trước theo ranh giới 00:00 UTC+7", () => {
    const r = checkDoseSafety({
      takenTimestampsISO: [
        "2026-12-17T16:30:00.000Z", // 23:30 VN ngày 17/12 (hôm qua!)
      ],
      candidateISO: "2026-12-18T01:00:00.000Z", // 08:00 VN ngày 18/12
      maxPerDay: 1,
      minIntervalMinutes: 240,
    });
    expect(r.countToday).toBe(0);
    expect(r.overMax).toBe(false);
    expect(r.tooSoon).toBe(false);
  });

  it("cảnh báo / chặn khi chưa đủ min_interval_minutes và tính đúng nextAllowedAtISO", () => {
    const last = "2026-12-18T01:00:00.000Z"; // 08:00 VN
    const cand = "2026-12-18T03:30:00.000Z"; // 10:30 VN (mới 150 phút < 240 phút)
    const r = checkDoseSafety({
      takenTimestampsISO: [last],
      candidateISO: cand,
      maxPerDay: 4,
      minIntervalMinutes: 240,
    });
    expect(r.overMax).toBe(false);
    expect(r.tooSoon).toBe(true);
    expect(r.minutesSinceLast).toBe(150);
    expect(r.nextAllowedAtISO).toBe("2026-12-18T05:00:00.000Z"); // 12:00 VN
  });

  it("cho phép khi vừa chạm đúng min_interval_minutes", () => {
    const r = checkDoseSafety({
      takenTimestampsISO: ["2026-12-18T01:00:00.000Z"],
      candidateISO: "2026-12-18T05:00:00.000Z", // đúng 240 phút
      maxPerDay: 4,
      minIntervalMinutes: 240,
    });
    expect(r.tooSoon).toBe(false);
    expect(r.minutesSinceLast).toBe(240);
  });
});

describe("findScheduledIntervalWarnings (C8 - thuốc có lịch)", () => {
  it("trả về cảnh báo cho thuốc có lịch đặt min_interval_minutes vừa uống quá gần", () => {
    const warnings = findScheduledIntervalWarnings({
      pendingMeds: [
        { id: "m1", name: "Thuốc A", minIntervalMinutes: 240 },
        { id: "m2", name: "Thuốc B", minIntervalMinutes: null },
      ],
      recentTakenByMed: {
        m1: ["2026-12-18T02:00:00.000Z"], // 09:00 VN
        m2: ["2026-12-18T02:30:00.000Z"],
      },
      candidateISO: "2026-12-18T04:00:00.000Z", // 11:00 VN (120 phút < 240)
    });
    expect(warnings).toHaveLength(1);
    expect(warnings[0].medName).toBe("Thuốc A");
    expect(warnings[0].minutesSinceLast).toBe(120);
  });
});
