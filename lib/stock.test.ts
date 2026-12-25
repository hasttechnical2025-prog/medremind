import { describe, it, expect } from "vitest";
import { dosesPerDay, stockStatus } from "./stock";
import type { Schedule } from "./types";

function sched(days: number[], active = true): Schedule {
  return { id: "s", time_of_day: "08:00:00", days_of_week: days, active };
}

const EVERYDAY = [1, 2, 3, 4, 5, 6, 7];

describe("dosesPerDay", () => {
  it("2 viên/lần, 1 lịch mỗi ngày -> 2/ngày", () => {
    expect(dosesPerDay({ dose_qty: 2, schedules: [sched(EVERYDAY)] })).toBe(2);
  });
  it("2 lịch mỗi ngày (sáng+tối), 1 viên/lần -> 2/ngày", () => {
    expect(dosesPerDay({ dose_qty: 1, schedules: [sched(EVERYDAY), sched(EVERYDAY)] })).toBe(2);
  });
  it("cách ngày (T2,T4,T6) 1 viên/lần -> 3/7 mỗi ngày", () => {
    expect(dosesPerDay({ dose_qty: 1, schedules: [sched([1, 3, 5])] })).toBeCloseTo(3 / 7);
  });
  it("bỏ lịch đã tắt", () => {
    expect(dosesPerDay({ dose_qty: 1, schedules: [sched(EVERYDAY), sched(EVERYDAY, false)] })).toBe(1);
  });
});

describe("stockStatus", () => {
  const today = "2026-12-16";

  it("chưa nhập kho -> none", () => {
    const s = stockStatus(
      { dose_qty: 1, stock_qty: null, low_stock_days: 5, schedules: [sched(EVERYDAY)] },
      today,
    );
    expect(s.level).toBe("none");
    expect(s.daysLeft).toBeNull();
    expect(s.untilISO).toBeNull();
  });

  it("còn 4 viên, uống 2/ngày -> sắp hết, đủ 2 ngày, đến 18/12", () => {
    const s = stockStatus(
      { dose_qty: 2, stock_qty: 4, low_stock_days: 5, schedules: [sched(EVERYDAY)] },
      today,
    );
    expect(s.level).toBe("low");
    expect(s.daysLeft).toBe(2);
    expect(s.untilISO).toBe("2026-12-18");
  });

  it("còn 48 viên, uống 1/ngày -> đủ dùng", () => {
    const s = stockStatus(
      { dose_qty: 1, stock_qty: 48, low_stock_days: 5, schedules: [sched(EVERYDAY)] },
      today,
    );
    expect(s.level).toBe("ok");
    expect(s.daysLeft).toBe(48);
  });

  it("đúng ngưỡng (đủ = low_stock_days) vẫn tính sắp hết", () => {
    const s = stockStatus(
      { dose_qty: 2, stock_qty: 10, low_stock_days: 5, schedules: [sched(EVERYDAY)] },
      today,
    );
    expect(s.daysLeft).toBe(5);
    expect(s.level).toBe("low");
  });

  it("có kho nhưng không có lịch -> đủ, không ước lượng ngày", () => {
    const s = stockStatus(
      { dose_qty: 1, stock_qty: 5, low_stock_days: 5, schedules: [] },
      today,
    );
    expect(s.level).toBe("ok");
    expect(s.daysLeft).toBeNull();
    expect(s.untilISO).toBeNull();
  });

  it("cách ngày: còn 10, uống 1 viên các ngày T2/T4/T6 -> còn ~23 ngày, đủ dùng", () => {
    const s = stockStatus(
      { dose_qty: 1, stock_qty: 10, low_stock_days: 5, schedules: [sched([1, 3, 5])] },
      today,
    );
    expect(s.daysLeft).toBe(23);
    expect(s.level).toBe("ok");
  });

  it("chế độ Đến khi hết: còn 2 viên vẫn không báo sắp hết, giữ dự kiến hết", () => {
    const s = stockStatus(
      {
        dose_qty: 1,
        stock_qty: 2,
        low_stock_days: 5,
        until_empty: true,
        schedules: [sched(EVERYDAY)],
      },
      today,
    );
    expect(s.level).toBe("until_empty");
    expect(s.daysLeft).toBe(2);
    expect(s.untilISO).toBe("2026-12-18");
  });

  it("chế độ Đến khi hết: tồn kho về 0 -> empty (trung tính, không báo mua thêm)", () => {
    const s = stockStatus(
      {
        dose_qty: 1,
        stock_qty: 0,
        low_stock_days: 5,
        until_empty: true,
        schedules: [sched(EVERYDAY)],
      },
      today,
    );
    expect(s.level).toBe("empty");
    expect(s.daysLeft).toBe(0);
  });

  it("thuốc ngắn ngày có end_date: đủ dùng đến hết đợt -> không báo sắp hết", () => {
    const s = stockStatus(
      {
        dose_qty: 1,
        stock_qty: 3,
        low_stock_days: 5,
        end_date: "2026-12-18",
        schedules: [sched(EVERYDAY)],
      },
      today,
    );
    expect(s.daysLeft).toBe(3);
    expect(s.untilISO).toBe("2026-12-19");
    expect(s.level).toBe("ok");
  });

  it("thuốc ngắn ngày có end_date: thiếu thuốc so với phần còn lại của đợt -> vẫn báo sắp hết", () => {
    const s = stockStatus(
      {
        dose_qty: 1,
        stock_qty: 2,
        low_stock_days: 5,
        end_date: "2026-12-25",
        schedules: [sched(EVERYDAY)],
      },
      today,
    );
    expect(s.daysLeft).toBe(2);
    expect(s.level).toBe("low");
  });
});
