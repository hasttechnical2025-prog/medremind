import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDateTime,
  formatLongDate,
  formatNumber,
  formatTime,
} from "./format";

describe("formatDate", () => {
  it("chuỗi ngày YYYY-MM-DD -> DD/MM/YYYY", () => {
    expect(formatDate("2026-12-09")).toBe("09/12/2026");
  });

  it("luôn đủ 4 chữ số năm và 2 chữ số ngày/tháng", () => {
    expect(formatDate("2026-01-05")).toBe("05/01/2026");
  });

  it("ranh giới 0 giờ theo UTC+7: 17:00Z ngày 08 là 00:00 ngày 09 ở VN", () => {
    expect(formatDate(new Date("2026-12-08T17:00:00Z"))).toBe("09/12/2026");
  });

  it("trước ranh giới: 16:59Z ngày 08 vẫn là ngày 08 ở VN", () => {
    expect(formatDate(new Date("2026-12-08T16:59:00Z"))).toBe("08/12/2026");
  });
});

describe("formatTime", () => {
  it("24h theo giờ VN", () => {
    // 05:30Z = 12:30 VN
    expect(formatTime(new Date("2026-12-09T05:30:00Z"))).toBe("12:30");
  });

  it("nửa đêm VN = 00:00", () => {
    expect(formatTime(new Date("2026-12-08T17:00:00Z"))).toBe("00:00");
  });
});

describe("formatDateTime", () => {
  it("DD/MM/YYYY HH:mm", () => {
    expect(formatDateTime(new Date("2026-12-09T05:30:00Z"))).toBe(
      "09/12/2026 12:30",
    );
  });
});

describe("formatLongDate", () => {
  it("Thứ ..., DD/MM/YYYY (09/12/2026 là Thứ Tư)", () => {
    expect(formatLongDate("2026-12-09")).toBe("Thứ Tư, 09/12/2026");
  });
});

describe("formatNumber", () => {
  it("hàng nghìn dùng dấu chấm", () => {
    expect(formatNumber(1234)).toBe("1.234");
  });

  it("thập phân dùng dấu phẩy", () => {
    expect(formatNumber(1234.5)).toBe("1.234,5");
  });

  it("số 0", () => {
    expect(formatNumber(0)).toBe("0");
  });

  it("không thêm số 0 thừa ở phần thập phân", () => {
    expect(formatNumber(1.25)).toBe("1,25");
  });

  it("nhiều nhóm hàng nghìn", () => {
    expect(formatNumber(1234567.5)).toBe("1.234.567,5");
  });
});
