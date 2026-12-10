import { describe, expect, it } from "vitest";
import {
  diffMinutes,
  vnTimeTodayToISO,
  vnToday,
  vnTodayRangeUTC,
} from "./time";

describe("vnToday (ranh giới ngày theo UTC+7)", () => {
  it("00:30 giờ VN (17:30Z hôm trước) là ngày hôm sau", () => {
    expect(vnToday(new Date("2026-12-09T17:30:00Z")).iso).toBe("2026-12-10");
  });
  it("23:30 giờ VN (16:30Z) vẫn là ngày hiện tại", () => {
    expect(vnToday(new Date("2026-12-09T16:30:00Z")).iso).toBe("2026-12-09");
  });
});

describe("vnTodayRangeUTC", () => {
  it("đầu/cuối ngày VN quy về UTC", () => {
    const { startISO, endISO } = vnTodayRangeUTC(
      new Date("2026-12-10T05:00:00Z"),
    );
    expect(startISO).toBe("2026-12-09T17:00:00.000Z");
    expect(endISO).toBe("2026-12-10T17:00:00.000Z");
  });
});

describe("vnTimeTodayToISO", () => {
  it("12:30 giờ VN hôm nay -> 05:30Z", () => {
    expect(vnTimeTodayToISO("12:30", new Date("2026-12-10T05:00:00Z"))).toBe(
      "2026-12-10T05:30:00.000Z",
    );
  });
});

describe("diffMinutes", () => {
  it("trễ là dương", () => {
    expect(
      diffMinutes("2026-12-10T05:45:00Z", "2026-12-10T05:00:00Z"),
    ).toBe(45);
  });
  it("sớm là âm", () => {
    expect(
      diffMinutes("2026-12-10T04:20:00Z", "2026-12-10T05:00:00Z"),
    ).toBe(-40);
  });
});
