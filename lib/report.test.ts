import { describe, expect, it } from "vitest";
import {
  buildComplianceReport,
  parseReportRange,
  REPORT_DISCLAIMER,
  reportWindow,
  type ReportDoseInput,
} from "./report";

const NOW = new Date("2026-12-18T06:20:00.000Z"); // 18/12/2026 13:20 giờ VN

describe("reportWindow & parseReportRange (M4)", () => {
  it("tính đúng cửa sổ 7 ngày và 30 ngày theo giờ Việt Nam (UTC+7)", () => {
    const week = reportWindow("week", NOW);
    expect(week.days).toBe(7);
    expect(week.startDateISO).toBe("2026-12-12");
    expect(week.endDateISO).toBe("2026-12-18");
    expect(week.rangeLabel).toBe("12/12/2026 – 18/12/2026 (7 ngày · Theo tuần)");

    const month = reportWindow("month", NOW);
    expect(month.days).toBe(30);
    expect(month.startDateISO).toBe("2026-11-19");
    expect(month.endDateISO).toBe("2026-12-18");
    expect(month.rangeLabel).toBe(
      "19/11/2026 – 18/12/2026 (30 ngày · Theo tháng)",
    );
  });

  it("parseReportRange chuẩn hóa giá trị lạ về month", () => {
    expect(parseReportRange("week")).toBe("week");
    expect(parseReportRange("month")).toBe("month");
    expect(parseReportRange("year")).toBe("month");
    expect(parseReportRange(null)).toBe("month");
  });
});

describe("buildComplianceReport (M4)", () => {
  const medCrit = {
    id: "m1",
    name: "Levetiracetam 500mg",
    dose_text: "1 viên",
    instructions: "after_meal" as const,
    is_critical: true,
    as_needed: false,
  };
  const medNormal = {
    id: "m2",
    name: "Sắt III",
    dose_text: "1 ống",
    instructions: "before_meal" as const,
    is_critical: false,
    as_needed: false,
  };
  const medPrn = {
    id: "m3",
    name: "Paracetamol 500mg",
    dose_text: "1 viên",
    instructions: null,
    is_critical: false,
    as_needed: true,
  };

  it("tính đúng tỉ lệ đúng giờ / trễ / sớm / bỏ lỡ và tách riêng thuốc dùng khi cần", () => {
    const doses: ReportDoseInput[] = [
      // Đúng giờ (+5 phút)
      {
        id: "e1",
        scheduled_at: "2026-12-18T00:00:00.000Z", // 07:00 VN
        status: "taken",
        taken_at: "2026-12-18T00:05:00.000Z",
        medication: medCrit,
      },
      // Trễ (+45 phút)
      {
        id: "e2",
        scheduled_at: "2026-12-17T12:30:00.000Z", // 19:30 VN
        status: "taken",
        taken_at: "2026-12-17T13:15:00.000Z",
        medication: medCrit,
      },
      // Bỏ lỡ
      {
        id: "e3",
        scheduled_at: "2026-12-16T23:40:00.000Z", // 06:40 ngày 17/12 VN
        status: "missed",
        taken_at: null,
        medication: medNormal,
      },
      // Sớm (-40 phút)
      {
        id: "e4",
        scheduled_at: "2026-12-16T00:00:00.000Z", // 07:00 ngày 16/12 VN
        status: "taken",
        taken_at: "2026-12-15T23:20:00.000Z",
        medication: medNormal,
      },
      // Ngoài khung 7 ngày (10/12) -> bị loại
      {
        id: "e5",
        scheduled_at: "2026-12-10T00:00:00.000Z",
        status: "missed",
        taken_at: null,
        medication: medCrit,
      },
      // Đang chờ (scheduled) -> không tính vào báo cáo quá khứ
      {
        id: "e6",
        scheduled_at: "2026-12-18T12:30:00.000Z",
        status: "scheduled",
        taken_at: null,
        medication: medCrit,
      },
      // Thuốc dùng khi cần -> tách riêng sang prn
      {
        id: "e7",
        scheduled_at: "2026-12-16T14:15:00.000Z", // 21:15 VN
        status: "taken",
        taken_at: "2026-12-16T14:15:00.000Z",
        override_reason: "bác sĩ dặn dùng thêm",
        medication: medPrn,
      },
    ];

    const rep = buildComplianceReport({
      personId: "p1",
      personName: "Minh Anh",
      range: "week",
      doses,
      now: NOW,
    });

    expect(REPORT_DISCLAIMER).toBe("Dữ liệu tự ghi nhận, không phải chẩn đoán.");
    expect(rep.generatedAtLabel).toBe("18/12/2026 13:20");

    // 4 liều có lịch trong tuần: 1 đúng giờ, 1 trễ, 1 sớm, 1 bỏ lỡ -> 75% đã uống
    expect(rep.summary).toEqual({
      total: 4,
      taken: 3,
      onTime: 1,
      late: 1,
      early: 1,
      missed: 1,
      takenPct: 75,
      onTimePct: 25,
      lateEarlyPct: 50,
      missedPct: 25,
    });

    // Thuốc quan trọng đứng đầu
    expect(rep.meds).toHaveLength(2);
    expect(rep.meds[0].name).toBe("Levetiracetam 500mg");
    expect(rep.meds[0].isCritical).toBe(true);
    expect(rep.meds[0].takenPct).toBe(100);
    expect(rep.meds[0].meta).toBe("1 viên · Sau ăn · 07:00, 19:30");

    expect(rep.meds[1].name).toBe("Sắt III");
    expect(rep.meds[1].missed).toBe(1);
    expect(rep.meds[1].takenPct).toBe(50);

    // 3 ngày có sự kiện (18/12, 17/12, 16/12)
    expect(rep.days.map((d) => d.dateKey)).toEqual([
      "18/12/2026",
      "17/12/2026",
      "16/12/2026",
    ]);

    // 3 liều bất thường (trễ, bỏ lỡ, sớm)
    expect(rep.exceptions).toHaveLength(3);

    // Thuốc dùng khi cần tách riêng
    expect(rep.prn).toHaveLength(1);
    expect(rep.prn[0].medName).toBe("Paracetamol 500mg");
    expect(rep.prn[0].takenLabel).toBe("16/12/2026 21:15");
    expect(rep.prn[0].note).toBe("Admin ghi đè: bác sĩ dặn dùng thêm");
  });

  it("xử lý sạch khi chưa có dữ liệu trong kỳ", () => {
    const rep = buildComplianceReport({
      personId: "p2",
      personName: "Ông Nội",
      range: "month",
      doses: [],
      now: NOW,
    });
    expect(rep.summary.total).toBe(0);
    expect(rep.summary.takenPct).toBe(0);
    expect(rep.meds).toEqual([]);
    expect(rep.days).toEqual([]);
    expect(rep.prn).toEqual([]);
  });
});
