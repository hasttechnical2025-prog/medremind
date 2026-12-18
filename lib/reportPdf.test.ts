import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { buildComplianceReport, type ReportDoseInput } from "./report";
import { buildReportFilename, renderComplianceReportPdf } from "./reportPdf";

const NOW = new Date("2026-12-18T06:20:00.000Z"); // 18/12/2026 13:20 giờ VN

describe("renderComplianceReportPdf & buildReportFilename (M4)", () => {
  const sampleDoses: ReportDoseInput[] = [
    {
      id: "1",
      scheduled_at: "2026-12-18T00:00:00.000Z",
      status: "taken",
      taken_at: "2026-12-18T00:05:00.000Z",
      medication: {
        id: "m1",
        name: "Levetiracetam (LERACET) 500mg",
        dose_text: "1 viên",
        instructions: "after_meal",
        is_critical: true,
        as_needed: false,
      },
    },
    {
      id: "2",
      scheduled_at: "2026-12-17T12:30:00.000Z",
      status: "taken",
      taken_at: "2026-12-17T13:15:00.000Z",
      medication: {
        id: "m1",
        name: "Levetiracetam (LERACET) 500mg",
        dose_text: "1 viên",
        instructions: "after_meal",
        is_critical: true,
        as_needed: false,
      },
    },
    {
      id: "3",
      scheduled_at: "2026-12-16T23:40:00.000Z",
      status: "missed",
      taken_at: null,
      medication: {
        id: "m2",
        name: "Sắt III hydroxyl (POLYHEMA)",
        dose_text: "1 ống",
        instructions: "before_meal",
        is_critical: false,
        as_needed: false,
      },
    },
    {
      id: "4",
      scheduled_at: "2026-12-16T14:15:00.000Z",
      status: "taken",
      taken_at: "2026-12-16T14:15:00.000Z",
      override_reason: "bác sĩ dặn dùng thêm",
      medication: {
        id: "m3",
        name: "Paracetamol 500mg",
        dose_text: "1 viên",
        instructions: null,
        is_critical: false,
        as_needed: true,
      },
    },
  ];

  it("xuất file PDF khổ A4 hợp lệ cho cả báo cáo Theo tháng và Theo tuần", async () => {
    for (const range of ["month", "week"] as const) {
      const report = buildComplianceReport({
        personId: "p1",
        personName: "Minh Anh",
        range,
        doses: sampleDoses,
        now: NOW,
      });

      const bytes = await renderComplianceReportPdf(report, "MedRemind");
      expect(bytes.length).toBeGreaterThan(5000);
      // Header PDF chuẩn %PDF-
      const header = Buffer.from(bytes.slice(0, 5)).toString("ascii");
      expect(header).toBe("%PDF-");

      // Kiểm tra lại bằng PDFDocument.load -> đúng kích thước A4
      const parsed = await PDFDocument.load(bytes);
      expect(parsed.getPageCount()).toBeGreaterThanOrEqual(1);
      const { width, height } = parsed.getPage(0).getSize();
      expect(Math.round(width)).toBe(595);
      expect(Math.round(height)).toBe(842);
    }
  });

  it("tạo tên file tải xuống không dấu, an toàn", () => {
    const report = buildComplianceReport({
      personId: "p1",
      personName: "Ông Nội Đặng",
      range: "month",
      doses: [],
      now: NOW,
    });
    expect(buildReportFilename(report)).toBe(
      "bao-cao-tuan-thu-ong-noi-dang-30ngay-2026-12-18.pdf",
    );
  });
});
