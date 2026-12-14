import { describe, expect, it } from "vitest";
import {
  adherenceBadge,
  adherenceSummary,
  buoiInfo,
  buoiLabel,
  personTodayStatus,
  slotConfirmState,
} from "./doseStatus";

describe("slotConfirmState", () => {
  // Giờ "bây giờ" cố định để test ổn định.
  const now = new Date("2026-12-14T05:30:00Z"); // = 12:30 giờ VN
  const d = (
    status: "scheduled" | "taken" | "missed" | "skipped",
    takenMin = 0,
  ) => ({
    scheduled_at: "2026-12-14T05:30:00Z",
    status,
    taken_at:
      status === "taken"
        ? new Date(now.getTime() + takenMin * 60000).toISOString()
        : null,
  });

  it("done khi mọi liều đã uống", () => {
    expect(slotConfirmState("2026-12-14T05:30:00Z", [d("taken"), d("taken")], now)).toBe("done");
  });
  it("due khi đúng giờ (đã tới, trong 30')", () => {
    // scheduled = now -> diff 0 -> due
    expect(slotConfirmState("2026-12-14T05:30:00Z", [d("scheduled")], now)).toBe("due");
  });
  it("due khi trễ nhẹ trong 30'", () => {
    const sched = new Date(now.getTime() - 20 * 60000).toISOString();
    expect(slotConfirmState(sched, [{ scheduled_at: sched, status: "scheduled", taken_at: null }], now)).toBe("due");
  });
  it("early khi chưa tới giờ", () => {
    const sched = new Date(now.getTime() + 60 * 60000).toISOString();
    expect(slotConfirmState(sched, [{ scheduled_at: sched, status: "scheduled", taken_at: null }], now)).toBe("early");
  });
  it("late khi quá 30' nhưng chưa tới mốc bỏ lỡ", () => {
    const sched = new Date(now.getTime() - 60 * 60000).toISOString();
    expect(slotConfirmState(sched, [{ scheduled_at: sched, status: "scheduled", taken_at: null }], now)).toBe("late");
  });
  it("missed khi quá mốc missed_after (mặc định 120')", () => {
    const sched = new Date(now.getTime() - 150 * 60000).toISOString();
    expect(slotConfirmState(sched, [{ scheduled_at: sched, status: "scheduled", taken_at: null }], now)).toBe("missed");
  });
  it("missed khi đã đánh dấu missed dù chưa quá mốc", () => {
    const sched = new Date(now.getTime() - 40 * 60000).toISOString();
    expect(slotConfirmState(sched, [{ scheduled_at: sched, status: "missed", taken_at: null }], now)).toBe("missed");
  });
  it("chưa done nếu còn liều chưa uống (một phần)", () => {
    const sched = "2026-12-14T05:30:00Z";
    const r = slotConfirmState(sched, [d("taken"), { scheduled_at: sched, status: "scheduled", taken_at: null }], now);
    expect(r).toBe("due");
  });
});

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
  it("buoiInfo trả key + label khớp nhau", () => {
    expect(buoiInfo(7)).toEqual({ key: "sang", label: "Sáng" });
    expect(buoiInfo(12)).toEqual({ key: "trua", label: "Trưa" });
    expect(buoiInfo(15)).toEqual({ key: "chieu", label: "Chiều" });
    expect(buoiInfo(20)).toEqual({ key: "toi", label: "Tối" });
  });
});

describe("personTodayStatus", () => {
  const d = (scheduled_at: string, status: string, taken_at: string | null = null) =>
    ({ scheduled_at, status, taken_at }) as never;
  // 08:00 giờ VN = 01:00 UTC cùng ngày.
  const now = new Date("2026-12-13T01:00:00Z");

  it("không có liều -> done, 0/0", () => {
    const s = personTodayStatus([], now);
    expect(s.level).toBe("done");
    expect(s.total).toBe(0);
    expect(s.label).toBe("Không có liều hôm nay");
  });

  it("tất cả đã uống -> done, đủ", () => {
    const s = personTodayStatus(
      [d("2026-12-13T00:00:00Z", "taken", "2026-12-13T00:05:00Z")],
      now,
    );
    expect(s.level).toBe("done");
    expect(s.done).toBe(1);
    expect(s.total).toBe(1);
    expect(s.label).toBe("Đã uống đủ hôm nay");
  });

  it("liều tương lai -> upcoming (Sắp tới)", () => {
    const s = personTodayStatus([d("2026-12-13T05:00:00Z", "scheduled")], now); // VN 12:00
    expect(s.level).toBe("upcoming");
    expect(s.label).toBe("Sắp tới — 12:00");
  });

  it("đến giờ trong 30' -> due", () => {
    const s = personTodayStatus([d("2026-12-13T00:50:00Z", "scheduled")], now); // VN 07:50, 10' trước
    expect(s.level).toBe("due");
    expect(s.label).toBe("Đến giờ — 07:50");
  });

  it("quá 30' chưa uống -> late, 1 loại", () => {
    const s = personTodayStatus([d("2026-12-13T00:00:00Z", "scheduled")], now); // VN 07:00, 60' trước
    expect(s.level).toBe("late");
    expect(s.label).toBe("Trễ — 07:00 chưa xác nhận");
  });

  it("đã uống 1 + bỏ lỡ 1 -> late, còn 1, 1/2", () => {
    const s = personTodayStatus(
      [
        d("2026-12-13T00:00:00Z", "taken", "2026-12-13T00:05:00Z"),
        d("2026-12-13T00:30:00Z", "missed"), // VN 07:30
      ],
      now,
    );
    expect(s.level).toBe("late");
    expect(s.done).toBe(1);
    expect(s.total).toBe(2);
    expect(s.remaining).toBe(1);
    expect(s.label).toBe("Trễ — 07:30 chưa xác nhận");
  });

  it("mức nặng nhất thắng + đếm 'còn N loại'", () => {
    const s = personTodayStatus(
      [
        d("2026-12-13T00:00:00Z", "scheduled"), // late (VN 07:00)
        d("2026-12-13T05:00:00Z", "scheduled"), // upcoming (VN 12:00)
      ],
      now,
    );
    expect(s.level).toBe("late");
    expect(s.remaining).toBe(2);
    expect(s.label).toBe("Trễ — 07:00, còn 2 loại");
  });
});

describe("adherenceSummary", () => {
  const d = (scheduled_at: string, status: string, taken_at: string | null = null) =>
    ({ scheduled_at, status, taken_at }) as never;
  const now = new Date("2026-12-13T01:00:00Z");

  it("không có lần nào -> none", () => {
    const s = adherenceSummary([], now);
    expect(s.level).toBe("none");
    expect(s.total).toBe(0);
    expect(s.label).toBe("Chưa có lần nào trong 30 ngày");
  });

  it("tất cả đúng giờ -> ok", () => {
    const s = adherenceSummary(
      [
        d("2026-12-12T00:00:00Z", "taken", "2026-12-12T00:10:00Z"),
        d("2026-12-10T00:00:00Z", "taken", "2026-12-10T00:00:00Z"),
      ],
      now,
    );
    expect(s.level).toBe("ok");
    expect(s.ok).toBe(2);
    expect(s.total).toBe(2);
    expect(s.label).toBe("Đúng giờ tất cả");
  });

  it("có bỏ lỡ -> bad, gộp nhãn", () => {
    const s = adherenceSummary(
      [
        d("2026-12-12T00:00:00Z", "missed"),
        d("2026-12-11T00:00:00Z", "taken", "2026-12-11T00:45:00Z"), // trễ 45'
        d("2026-12-10T00:00:00Z", "taken", "2026-12-10T00:05:00Z"), // đúng giờ
      ],
      now,
    );
    expect(s.level).toBe("bad");
    expect(s.missed).toBe(1);
    expect(s.late).toBe(1);
    expect(s.ok).toBe(1);
    expect(s.total).toBe(3);
    expect(s.label).toBe("Bỏ lỡ 1 · Trễ 1");
  });

  it("chỉ trễ -> warn", () => {
    const s = adherenceSummary(
      [d("2026-12-12T00:00:00Z", "taken", "2026-12-12T00:45:00Z")],
      now,
    );
    expect(s.level).toBe("warn");
    expect(s.label).toBe("Trễ 1");
  });

  it("bỏ qua lần ngoài 30 ngày", () => {
    const s = adherenceSummary(
      [d("2026-10-01T00:00:00Z", "missed")], // hơn 30 ngày trước
      now,
    );
    expect(s.level).toBe("none");
    expect(s.total).toBe(0);
  });
});
