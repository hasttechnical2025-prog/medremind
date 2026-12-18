// Sinh file PDF khổ A4 tiếng Việt cho Báo cáo tuân thủ dùng thuốc (M4 - docs/07-V1.5-SPEC.md).
// Chạy hoàn toàn server-side bằng pdf-lib + fontkit (không khóa hạ tầng, không lưu Supabase Storage).
import fs from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import {
  PDFDocument,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import { formatNumber } from "./format";
import {
  REPORT_DISCLAIMER,
  REPORT_DISCLAIMER_SUB,
  type ComplianceReport,
  type ReportDayRow,
  type ReportDoseRow,
} from "./report";

const PAGE_W = 595.28; // A4 width (pt)
const PAGE_H = 841.89; // A4 height (pt)
const MARGIN_X = 36;
const MARGIN_TOP = 34;
const BOTTOM_LIMIT = 50; // Chừa khoảng cho chân trang trên mọi trang
const CONTENT_W = PAGE_W - MARGIN_X * 2;

const C = {
  teal: rgb(0.059, 0.463, 0.431), // #0f766e
  tealBg: rgb(0.941, 0.992, 0.98), // #f0fdfa
  tealBd: rgb(0.6, 0.965, 0.894), // #99f6e4
  ink: rgb(0.067, 0.094, 0.153), // #111827
  slate: rgb(0.2, 0.255, 0.333), // #334155
  muted: rgb(0.392, 0.455, 0.545), // #64748b
  surface: rgb(0.973, 0.98, 0.988), // #f8fafc
  border: rgb(0.886, 0.91, 0.941), // #e2e8f0
  borderStrong: rgb(0.796, 0.835, 0.882), // #cbd5e1
  ok: rgb(0.016, 0.471, 0.341), // #047857
  okBar: rgb(0.063, 0.725, 0.506), // #10b981
  okBg: rgb(0.925, 0.992, 0.961), // #ecfdf5
  warn: rgb(0.706, 0.325, 0.035), // #b45309
  warnBar: rgb(0.961, 0.62, 0.043), // #f59e0b
  warnBg: rgb(1, 0.984, 0.922), // #fffbeb
  bad: rgb(0.725, 0.11, 0.11), // #b91c1c
  badBar: rgb(0.937, 0.267, 0.267), // #ef4444
  badBg: rgb(0.996, 0.949, 0.949), // #fef2f2
  badBd: rgb(0.996, 0.792, 0.792), // #fecaca
  white: rgb(1, 1, 1),
};

let cachedRegular: Uint8Array | null = null;
let cachedBold: Uint8Array | null = null;
let cachedLogo: Uint8Array | null = null;

function loadAssets(): {
  regular: Uint8Array;
  bold: Uint8Array;
  logo: Uint8Array | null;
} {
  const root = process.cwd();
  if (!cachedRegular) {
    cachedRegular = fs.readFileSync(
      path.join(root, "lib", "fonts", "BeVietnamPro-Regular.ttf"),
    );
  }
  if (!cachedBold) {
    cachedBold = fs.readFileSync(
      path.join(root, "lib", "fonts", "BeVietnamPro-Bold.ttf"),
    );
  }
  if (cachedLogo === null) {
    const logoPath = path.join(root, "public", "icons", "icon-192.png");
    cachedLogo = fs.existsSync(logoPath) ? fs.readFileSync(logoPath) : new Uint8Array();
  }
  return {
    regular: cachedRegular,
    bold: cachedBold,
    logo: cachedLogo.length > 0 ? cachedLogo : null,
  };
}

/** Thay thế ký tự hiếm ngoài bộ glyph của font (tránh lỗi encodeText). */
function safeText(text: string, font: PDFFont): string {
  let out = "";
  for (const ch of text) {
    try {
      font.widthOfTextAtSize(ch, 10);
      out += ch;
    } catch {
      if (ch === "→") out += "->";
      else if (ch === "–" || ch === "—") out += "-";
      else out += " ";
    }
  }
  return out;
}

/** Ngắt dòng văn bản theo độ rộng tối đa (pt). */
function wrapText(
  raw: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
  maxLines = 4,
): string[] {
  const text = safeText(raw, font).trim();
  if (!text) return [""];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";

  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(test, size) <= maxWidth) {
      cur = test;
    } else {
      if (cur) lines.push(cur);
      // Nếu bản thân 1 từ dài hơn maxWidth, cắt bớt có dấu "…"
      if (font.widthOfTextAtSize(w, size) > maxWidth) {
        let cut = w;
        while (
          cut.length > 1 &&
          font.widthOfTextAtSize(`${cut}…`, size) > maxWidth
        ) {
          cut = cut.slice(0, -1);
        }
        cur = `${cut}…`;
      } else {
        cur = w;
      }
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines.length ? lines : [""];
}

function fitOneLine(
  raw: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string {
  const text = safeText(raw, font);
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && font.widthOfTextAtSize(`${cut}…`, size) > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

/** Tạo tên file tải xuống an toàn (ASCII slug). */
export function buildReportFilename(report: ComplianceReport): string {
  const slug = report.personName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "nguoi-uong";
  const period = report.window.range === "week" ? "7ngay" : "30ngay";
  return `bao-cao-tuan-thu-${slug}-${period}-${report.window.endDateISO}.pdf`;
}

export async function renderComplianceReportPdf(
  report: ComplianceReport,
  appName = "MedRemind",
): Promise<Uint8Array> {
  const { regular, bold, logo } = loadAssets();
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  pdfDoc.setTitle(`Báo cáo tuân thủ dùng thuốc - ${report.personName}`);
  pdfDoc.setCreator(appName);

  const fReg = await pdfDoc.embedFont(regular, { subset: true });
  const fBold = await pdfDoc.embedFont(bold, { subset: true });
  let logoImg: PDFImage | null = null;
  if (logo) {
    try {
      logoImg = await pdfDoc.embedPng(logo);
    } catch {
      logoImg = null;
    }
  }

  let page: PDFPage = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN_TOP;

  function newPage() {
    page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - MARGIN_TOP;
  }

  function ensureSpace(h: number): boolean {
    if (y - h < BOTTOM_LIMIT) {
      newPage();
      return true;
    }
    return false;
  }

  function drawText(
    txt: string,
    x: number,
    baselineY: number,
    opts: { font?: PDFFont; size?: number; color?: RGB; align?: "left" | "center" | "right"; boxW?: number } = {},
  ) {
    const font = opts.font ?? fReg;
    const size = opts.size ?? 9;
    const color = opts.color ?? C.ink;
    const s = safeText(txt, font);
    let drawX = x;
    if (opts.align === "right" && opts.boxW !== undefined) {
      drawX = x + opts.boxW - font.widthOfTextAtSize(s, size);
    } else if (opts.align === "center" && opts.boxW !== undefined) {
      drawX = x + (opts.boxW - font.widthOfTextAtSize(s, size)) / 2;
    }
    page.drawText(s, { x: drawX, y: baselineY, font, size, color });
  }

  function drawSectionHeader(title: string) {
    ensureSpace(28);
    drawText(title.toUpperCase(), MARGIN_X, y - 10, {
      font: fBold,
      size: 9.5,
      color: C.teal,
    });
    page.drawLine({
      start: { x: MARGIN_X, y: y - 15 },
      end: { x: MARGIN_X + CONTENT_W, y: y - 15 },
      thickness: 1.2,
      color: C.teal,
    });
    y -= 23;
  }

  function drawPill(
    label: string,
    rightX: number,
    baselineY: number,
    kind: "ok" | "late" | "due" | "bad" | "mute",
  ) {
    const bg =
      kind === "ok"
        ? C.okBg
        : kind === "bad"
          ? C.badBg
          : kind === "late" || kind === "due"
            ? C.warnBg
            : C.surface;
    const fg =
      kind === "ok"
        ? C.ok
        : kind === "bad"
          ? C.bad
          : kind === "late" || kind === "due"
            ? C.warn
            : C.muted;
    const size = 7.8;
    const s = safeText(label, fBold);
    const tw = fBold.widthOfTextAtSize(s, size);
    const pw = tw + 11;
    const ph = 13.5;
    const px = rightX - pw;
    const py = baselineY - 3.3;
    page.drawRectangle({ x: px, y: py, width: pw, height: ph, color: bg });
    page.drawText(s, { x: px + 5.5, y: baselineY, font: fBold, size, color: fg });
  }

  // ===== 0. ĐẦU TRANG A4 =====
  const headerTop = y;
  const logoSize = 34;
  let titleLeft = MARGIN_X;
  if (logoImg) {
    page.drawImage(logoImg, {
      x: MARGIN_X,
      y: headerTop - logoSize,
      width: logoSize,
      height: logoSize,
    });
    titleLeft = MARGIN_X + logoSize + 10;
  }
  drawText(`${appName.toUpperCase()} · SỔ THEO DÕI GIA ĐÌNH`, titleLeft, headerTop - 10, {
    font: fBold,
    size: 8,
    color: C.teal,
  });
  drawText("BÁO CÁO TUÂN THỦ DÙNG THUỐC", titleLeft, headerTop - 27, {
    font: fBold,
    size: 13.5,
    color: C.ink,
  });

  // Khối meta bên phải
  const metaW = 210;
  const metaX = MARGIN_X + CONTENT_W - metaW;
  drawText(`Người dùng thuốc: ${report.personName}`, metaX, headerTop - 9, {
    font: fBold,
    size: 8.5,
    color: C.ink,
    align: "right",
    boxW: metaW,
  });
  drawText(`Kỳ: ${report.window.rangeLabel}`, metaX, headerTop - 21, {
    font: fReg,
    size: 7.8,
    color: C.slate,
    align: "right",
    boxW: metaW,
  });
  drawText(`Ngày xuất: ${report.generatedAtLabel}`, metaX, headerTop - 33, {
    font: fReg,
    size: 7.8,
    color: C.muted,
    align: "right",
    boxW: metaW,
  });

  y = headerTop - 44;
  page.drawLine({
    start: { x: MARGIN_X, y },
    end: { x: MARGIN_X + CONTENT_W, y },
    thickness: 1.6,
    color: C.teal,
  });
  y -= 10;

  // ===== TUYÊN BỐ BẮT BUỘC =====
  const discH = 30;
  page.drawRectangle({
    x: MARGIN_X,
    y: y - discH,
    width: CONTENT_W,
    height: discH,
    color: C.surface,
    borderColor: C.borderStrong,
    borderWidth: 0.7,
  });
  page.drawRectangle({
    x: MARGIN_X,
    y: y - discH,
    width: 3.2,
    height: discH,
    color: C.teal,
  });
  drawText(REPORT_DISCLAIMER, MARGIN_X + 10, y - 11.5, {
    font: fBold,
    size: 8.4,
    color: C.ink,
  });
  drawText(REPORT_DISCLAIMER_SUB, MARGIN_X + 10, y - 23.5, {
    font: fReg,
    size: 7.6,
    color: C.slate,
  });
  y -= discH + 14;

  // ===== 1. TỔNG QUAN TUÂN THỦ =====
  drawSectionHeader("1. Tổng quan tuân thủ trong kỳ");
  const { summary } = report;
  const cardGap = 8;
  const cardW = (CONTENT_W - cardGap * 3) / 4;
  const cardH = 54;

  const lateSub =
    summary.early > 0
      ? `Trễ ${formatNumber(summary.late)} · Sớm ${formatNumber(summary.early)} (${formatNumber(summary.lateEarlyPct)}%)`
      : `Trễ ${formatNumber(summary.late)} (${formatNumber(summary.lateEarlyPct)}%)`;

  const cards = [
    {
      label: "Tỉ lệ đã uống",
      value: `${formatNumber(summary.takenPct)}%`,
      sub: `${formatNumber(summary.taken)} / ${formatNumber(summary.total)} liều`,
      bg: C.tealBg,
      bd: C.tealBd,
      fg: C.teal,
    },
    {
      label: "Đúng giờ (±30 phút)",
      value: formatNumber(summary.onTime),
      sub: `${formatNumber(summary.onTimePct)}% tổng số liều`,
      bg: C.surface,
      bd: C.border,
      fg: C.ok,
    },
    {
      label: "Trễ / Sớm (>30 phút)",
      value: formatNumber(summary.late + summary.early),
      sub: lateSub,
      bg: C.surface,
      bd: C.border,
      fg: C.warn,
    },
    {
      label: "Bỏ lỡ",
      value: formatNumber(summary.missed),
      sub: `${formatNumber(summary.missedPct)}% tổng số liều`,
      bg: C.surface,
      bd: C.border,
      fg: C.bad,
    },
  ];

  cards.forEach((c, idx) => {
    const cx = MARGIN_X + idx * (cardW + cardGap);
    page.drawRectangle({
      x: cx,
      y: y - cardH,
      width: cardW,
      height: cardH,
      color: c.bg,
      borderColor: c.bd,
      borderWidth: 0.8,
    });
    drawText(c.label, cx + 8, y - 13, { font: fBold, size: 7.4, color: c.fg });
    drawText(c.value, cx + 8, y - 34, { font: fBold, size: 16.5, color: c.fg });
    drawText(fitOneLine(c.sub, fReg, 7.2, cardW - 14), cx + 8, y - 47, {
      font: fReg,
      size: 7.2,
      color: C.muted,
    });
  });
  y -= cardH + 9;

  // Thanh phân bố ngang
  const barH = 7;
  page.drawRectangle({
    x: MARGIN_X,
    y: y - barH,
    width: CONTENT_W,
    height: barH,
    color: C.border,
  });
  if (summary.total > 0) {
    let bx = MARGIN_X;
    const wOk = (summary.onTime / summary.total) * CONTENT_W;
    const wLate = ((summary.late + summary.early) / summary.total) * CONTENT_W;
    const wMiss = Math.max(0, CONTENT_W - wOk - wLate);
    if (wOk > 0) {
      page.drawRectangle({ x: bx, y: y - barH, width: wOk, height: barH, color: C.okBar });
      bx += wOk;
    }
    if (wLate > 0) {
      page.drawRectangle({ x: bx, y: y - barH, width: wLate, height: barH, color: C.warnBar });
      bx += wLate;
    }
    if (wMiss > 0) {
      page.drawRectangle({ x: bx, y: y - barH, width: wMiss, height: barH, color: C.badBar });
    }
  }
  y -= barH + 11;
  drawText(`Đúng giờ: ${formatNumber(summary.onTimePct)}%`, MARGIN_X, y, {
    size: 7.4,
    color: C.muted,
  });
  drawText(`Trễ/Sớm: ${formatNumber(summary.lateEarlyPct)}%`, MARGIN_X, y, {
    size: 7.4,
    color: C.muted,
    align: "center",
    boxW: CONTENT_W,
  });
  drawText(`Bỏ lỡ: ${formatNumber(summary.missedPct)}%`, MARGIN_X, y, {
    size: 7.4,
    color: C.muted,
    align: "right",
    boxW: CONTENT_W,
  });
  y -= 16;

  // ===== 2. TỈ LỆ TUÂN THỦ THEO TỪNG THUỐC =====
  drawSectionHeader("2. Tỉ lệ tuân thủ theo từng thuốc");

  const medCols = [
    { label: "Tên thuốc & lịch dùng", w: 235, align: "left" as const },
    { label: "Tổng", w: 40, align: "center" as const },
    { label: "Đúng giờ", w: 74, align: "center" as const },
    { label: "Trễ/Sớm", w: 50, align: "center" as const },
    { label: "Bỏ lỡ", w: 46, align: "center" as const },
    { label: "Đã uống", w: CONTENT_W - 445, align: "right" as const },
  ];

  function drawTableHeader(
    cols: { label: string; w: number; align: "left" | "center" | "right" }[],
    startX = MARGIN_X,
  ) {
    const th = 20;
    const totalW = cols.reduce((acc, c) => acc + c.w, 0);
    page.drawRectangle({
      x: startX,
      y: y - th,
      width: totalW,
      height: th,
      color: C.surface,
    });
    page.drawLine({
      start: { x: startX, y },
      end: { x: startX + totalW, y },
      thickness: 0.7,
      color: C.borderStrong,
    });
    page.drawLine({
      start: { x: startX, y: y - th },
      end: { x: startX + totalW, y: y - th },
      thickness: 1,
      color: C.borderStrong,
    });
    let cx = startX;
    for (const c of cols) {
      drawText(c.label, cx + 5, y - 13, {
        font: fBold,
        size: 7.8,
        color: C.slate,
        align: c.align,
        boxW: c.w - 10,
      });
      cx += c.w;
    }
    y -= th;
  }

  if (report.meds.length === 0) {
    drawText(
      "Chưa có liều thuốc theo lịch nào được ghi nhận trong kỳ báo cáo này.",
      MARGIN_X,
      y - 10,
      { size: 8.5, color: C.muted },
    );
    y -= 24;
  } else {
    drawTableHeader(medCols);
    for (const m of report.meds) {
      const nameLines = wrapText(
        m.isCritical ? `${m.name} [Quan trọng]` : m.name,
        fBold,
        8.6,
        medCols[0].w - 10,
        2,
      );
      const rowH = nameLines.length > 1 ? 39 : 30;
      if (ensureSpace(rowH + 4)) {
        drawTableHeader(medCols);
      }

      // Tên thuốc + nhãn Quan trọng (vẽ màu đỏ riêng nếu vừa 1 dòng)
      const col0X = MARGIN_X + 5;
      if (m.isCritical && fBold.widthOfTextAtSize(safeText(m.name, fBold), 8.6) + 58 <= medCols[0].w - 10) {
        const cleanName = safeText(m.name, fBold);
        drawText(cleanName, col0X, y - 12, { font: fBold, size: 8.6, color: C.ink });
        const badgeX = col0X + fBold.widthOfTextAtSize(cleanName, 8.6) + 5;
        const tag = "Quan trọng";
        const tw = fBold.widthOfTextAtSize(tag, 6.8) + 8;
        page.drawRectangle({
          x: badgeX,
          y: y - 14.5,
          width: tw,
          height: 11.5,
          color: C.badBg,
          borderColor: C.badBd,
          borderWidth: 0.5,
        });
        drawText(tag, badgeX + 4, y - 11.2, { font: fBold, size: 6.8, color: C.bad });
        drawText(fitOneLine(m.meta, fReg, 7.3, medCols[0].w - 10), col0X, y - 23.5, {
          size: 7.3,
          color: C.muted,
        });
      } else {
        nameLines.forEach((ln, i) => {
          drawText(ln, col0X, y - 11 - i * 10.5, {
            font: fBold,
            size: 8.4,
            color: C.ink,
          });
        });
        drawText(
          fitOneLine(m.meta, fReg, 7.3, medCols[0].w - 10),
          col0X,
          y - 11 - nameLines.length * 10.5 - 1,
          { size: 7.3, color: C.muted },
        );
      }

      const midY = y - 16;
      let cx = MARGIN_X + medCols[0].w;
      drawText(formatNumber(m.total), cx + 5, midY, {
        size: 8.4,
        align: "center",
        boxW: medCols[1].w - 10,
      });
      cx += medCols[1].w;

      drawText(
        `${formatNumber(m.onTime)} (${formatNumber(m.onTimePct)}%)`,
        cx + 5,
        midY,
        { font: fBold, size: 8.2, color: C.ok, align: "center", boxW: medCols[2].w - 10 },
      );
      cx += medCols[2].w;

      const le = m.late + m.early;
      drawText(formatNumber(le), cx + 5, midY, {
        size: 8.4,
        color: le > 0 ? C.warn : C.muted,
        align: "center",
        boxW: medCols[3].w - 10,
      });
      cx += medCols[3].w;

      drawText(formatNumber(m.missed), cx + 5, midY, {
        font: m.missed > 0 ? fBold : fReg,
        size: 8.4,
        color: m.missed > 0 ? C.bad : C.muted,
        align: "center",
        boxW: medCols[4].w - 10,
      });
      cx += medCols[4].w;

      // Cột cuối: % + thanh tiến độ nhỏ
      const lastW = medCols[5].w;
      drawText(`${formatNumber(m.takenPct)}%`, cx + 5, y - 12.5, {
        font: fBold,
        size: 8.8,
        color: C.teal,
        align: "right",
        boxW: lastW - 10,
      });
      const pBarW = lastW - 14;
      const pBarX = cx + 9;
      const pBarY = y - 22;
      page.drawRectangle({ x: pBarX, y: pBarY, width: pBarW, height: 4, color: C.border });
      if (m.takenPct > 0) {
        page.drawRectangle({
          x: pBarX,
          y: pBarY,
          width: (m.takenPct / 100) * pBarW,
          height: 4,
          color: C.teal,
        });
      }

      y -= rowH;
      page.drawLine({
        start: { x: MARGIN_X, y },
        end: { x: MARGIN_X + CONTENT_W, y },
        thickness: 0.6,
        color: C.border,
      });
    }
    y -= 14;
  }

  // ===== 3 & 4. CHI TIẾT THEO NGÀY (THÁNG vs TUẦN) =====
  let nextSectionNo = 3;

  if (report.window.range === "month") {
    // Mục 3: Tổng hợp theo ngày trong kỳ (2 cột gọn nếu > 8 ngày)
    drawSectionHeader(
      `${nextSectionNo}. Tổng hợp theo ngày trong kỳ (${formatNumber(report.window.days)} ngày)`,
    );
    nextSectionNo++;

    if (report.days.length === 0) {
      drawText("Chưa có dữ liệu theo ngày trong kỳ này.", MARGIN_X, y - 10, {
        size: 8.4,
        color: C.muted,
      });
      y -= 24;
    } else {
      const useTwoCols = report.days.length > 8;
      const colGap = 12;
      const tblW = useTwoCols ? (CONTENT_W - colGap) / 2 : CONTENT_W;
      const dCols = useTwoCols
        ? [
            { label: "Ngày", w: 84, align: "left" as const },
            { label: "Đã uống", w: 46, align: "center" as const },
            { label: "Đúng giờ", w: 48, align: "center" as const },
            { label: "Trễ/Lỡ", w: tblW - 178, align: "center" as const },
          ]
        : [
            { label: "Ngày", w: 140, align: "left" as const },
            { label: "Đã uống", w: 110, align: "center" as const },
            { label: "Đúng giờ", w: 110, align: "center" as const },
            { label: "Trễ/Lỡ", w: tblW - 360, align: "center" as const },
          ];

      const half = useTwoCols ? Math.ceil(report.days.length / 2) : report.days.length;
      const leftDays = report.days.slice(0, half);
      const rightDays = useTwoCols ? report.days.slice(half) : [];
      const rowH = 17.5;
      const blockH = 20 + leftDays.length * rowH + 18;
      ensureSpace(Math.min(blockH, 160));

      const drawDaySubTable = (rows: ReportDayRow[], startX: number, startY: number): number => {
        let cy = startY;
        const th = 19;
        page.drawRectangle({ x: startX, y: cy - th, width: tblW, height: th, color: C.surface });
        page.drawLine({
          start: { x: startX, y: cy },
          end: { x: startX + tblW, y: cy },
          thickness: 0.7,
          color: C.borderStrong,
        });
        page.drawLine({
          start: { x: startX, y: cy - th },
          end: { x: startX + tblW, y: cy - th },
          thickness: 0.9,
          color: C.borderStrong,
        });
        let hx = startX;
        for (const c of dCols) {
          drawText(c.label, hx + 4, cy - 12.5, {
            font: fBold,
            size: 7.5,
            color: C.slate,
            align: c.align,
            boxW: c.w - 8,
          });
          hx += c.w;
        }
        cy -= th;

        for (const r of rows) {
          const dotColor = r.missed > 0 ? C.badBar : r.lateEarly > 0 ? C.warnBar : C.okBar;
          const warnParts: string[] = [];
          if (r.lateEarly > 0) warnParts.push(`Trễ ${formatNumber(r.lateEarly)}`);
          if (r.missed > 0) warnParts.push(`Lỡ ${formatNumber(r.missed)}`);
          const warnTxt = warnParts.length ? warnParts.join(" · ") : "—";
          const warnCol = r.missed > 0 ? C.bad : r.lateEarly > 0 ? C.warn : C.muted;

          const baseY = cy - 12;
          page.drawCircle({
            x: startX + 8,
            y: baseY + 2.6,
            size: 2.8,
            color: dotColor,
          });
          drawText(r.dateKey, startX + 15, baseY, { size: 7.8, color: C.ink });

          let cx = startX + dCols[0].w;
          drawText(`${formatNumber(r.done)}/${formatNumber(r.total)}`, cx + 4, baseY, {
            size: 7.8,
            align: "center",
            boxW: dCols[1].w - 8,
          });
          cx += dCols[1].w;
          drawText(formatNumber(r.onTime), cx + 4, baseY, {
            size: 7.8,
            color: C.ok,
            align: "center",
            boxW: dCols[2].w - 8,
          });
          cx += dCols[2].w;
          drawText(fitOneLine(warnTxt, r.missed > 0 ? fBold : fReg, 7.5, dCols[3].w - 6), cx + 3, baseY, {
            font: r.missed > 0 ? fBold : fReg,
            size: 7.5,
            color: warnCol,
            align: "center",
            boxW: dCols[3].w - 6,
          });

          cy -= rowH;
          page.drawLine({
            start: { x: startX, y: cy },
            end: { x: startX + tblW, y: cy },
            thickness: 0.5,
            color: C.border,
          });
        }
        return cy;
      };

      // Nếu cả bảng ngày vừa trang hiện tại, vẽ song song 2 cột; nếu quá dài, sang trang mới trước.
      if (y - (20 + leftDays.length * rowH) < BOTTOM_LIMIT) {
        newPage();
      }
      const startY = y;
      const endLeft = drawDaySubTable(leftDays, MARGIN_X, startY);
      const endRight =
        useTwoCols && rightDays.length > 0
          ? drawDaySubTable(rightDays, MARGIN_X + tblW + colGap, startY)
          : endLeft;
      y = Math.min(endLeft, endRight) - 10;

      // Chú thích chấm màu
      const legItems: { color: RGB; text: string }[] = [
        { color: C.okBar, text: "Uống đủ & đúng giờ" },
        { color: C.warnBar, text: "Có liều trễ / sớm (>30 phút)" },
        { color: C.badBar, text: "Có liều bỏ lỡ" },
      ];
      let lx = MARGIN_X;
      for (const item of legItems) {
        page.drawCircle({ x: lx + 3, y: y + 2.5, size: 2.8, color: item.color });
        drawText(item.text, lx + 9, y, { size: 7.3, color: C.muted });
        lx += fReg.widthOfTextAtSize(safeText(item.text, fReg), 7.3) + 22;
      }
      y -= 16;
    }

    // Mục 4: Các liều bỏ lỡ hoặc trễ cần lưu ý
    drawSectionHeader(
      `${nextSectionNo}. Các liều bỏ lỡ hoặc trễ cần lưu ý (${formatNumber(report.exceptions.length)} liều)`,
    );
    nextSectionNo++;
    drawDoseDetailTable(report.exceptions, "month");
  } else {
    // Báo cáo Theo tuần: chi tiết từng liều theo ngày
    drawSectionHeader(
      `${nextSectionNo}. Chi tiết từng liều theo ngày (${formatNumber(report.window.days)} ngày)`,
    );
    nextSectionNo++;
    drawDoseDetailTable(report.logs, "week");
  }

  function drawDoseDetailTable(rows: ReportDoseRow[], mode: "month" | "week") {
    if (rows.length === 0) {
      const msg =
        mode === "month"
          ? report.summary.total > 0
            ? "Không có liều bỏ lỡ hay trễ nào trong kỳ báo cáo này."
            : "Chưa có dữ liệu trong kỳ báo cáo này."
          : "Chưa có liều thuốc theo lịch nào trong 7 ngày gần nhất.";
      drawText(msg, MARGIN_X, y - 10, { size: 8.4, color: C.muted });
      y -= 24;
      return;
    }

    const cols =
      mode === "month"
        ? [
            { label: "Ngày", w: 72, align: "left" as const },
            { label: "Lịch -> Thực uống", w: 94, align: "left" as const },
            { label: "Tên thuốc", w: CONTENT_W - 266, align: "left" as const },
            { label: "Trạng thái", w: 100, align: "right" as const },
          ]
        : [
            { label: "Ngày", w: 68, align: "left" as const },
            { label: "Giờ lịch", w: 50, align: "left" as const },
            { label: "Giờ uống", w: 54, align: "left" as const },
            { label: "Tên thuốc", w: CONTENT_W - 268, align: "left" as const },
            { label: "Trạng thái", w: 96, align: "right" as const },
          ];

    drawTableHeader(cols);
    for (const r of rows) {
      const rowH = 21;
      if (ensureSpace(rowH + 4)) {
        drawTableHeader(cols);
      }
      const baseY = y - 13.5;
      let cx = MARGIN_X;
      drawText(r.dateLabel, cx + 5, baseY, { size: 8, color: C.ink });
      cx += cols[0].w;

      if (mode === "month") {
        drawText(`${r.schedTime} -> ${r.takenTime}`, cx + 5, baseY, {
          size: 8,
          color: C.slate,
        });
        cx += cols[1].w;
      } else {
        drawText(r.schedTime, cx + 5, baseY, { size: 8, color: C.slate });
        cx += cols[1].w;
        drawText(r.takenTime, cx + 5, baseY, {
          size: 8,
          color: r.takenTime === "—" ? C.muted : C.ink,
        });
        cx += cols[2].w;
      }

      const medColW = mode === "month" ? cols[2].w : cols[3].w;
      const medLabel = r.isCritical ? `${r.medName} (Quan trọng)` : r.medName;
      drawText(fitOneLine(medLabel, fReg, 8, medColW - 10), cx + 5, baseY, {
        size: 8,
        color: C.ink,
      });

      drawPill(r.statusLabel, MARGIN_X + CONTENT_W - 5, baseY, r.kind);

      y -= rowH;
      page.drawLine({
        start: { x: MARGIN_X, y },
        end: { x: MARGIN_X + CONTENT_W, y },
        thickness: 0.5,
        color: C.border,
      });
    }
    y -= 14;
  }

  // ===== THUỐC DÙNG KHI CẦN (M2, nếu có) =====
  if (report.prn.length > 0) {
    drawSectionHeader(
      `${nextSectionNo}. Thuốc dùng khi cần (không gộp vào tỉ lệ lịch cố định)`,
    );
    const prnCols = [
      { label: "Thời điểm uống", w: 102, align: "left" as const },
      { label: "Tên thuốc", w: 165, align: "left" as const },
      { label: "Liều", w: 72, align: "left" as const },
      { label: "Ghi chú", w: CONTENT_W - 339, align: "left" as const },
    ];
    drawTableHeader(prnCols);
    for (const p of report.prn) {
      const noteLines = wrapText(p.note, fReg, 7.8, prnCols[3].w - 10, 2);
      const rowH = noteLines.length > 1 ? 30 : 21;
      if (ensureSpace(rowH + 4)) {
        drawTableHeader(prnCols);
      }
      const baseY = y - 13.5;
      let cx = MARGIN_X;
      drawText(p.takenLabel, cx + 5, baseY, { size: 7.9, color: C.ink });
      cx += prnCols[0].w;
      drawText(fitOneLine(p.medName, fBold, 8, prnCols[1].w - 10), cx + 5, baseY, {
        font: fBold,
        size: 8,
        color: C.ink,
      });
      cx += prnCols[1].w;
      drawText(fitOneLine(p.doseText, fReg, 8, prnCols[2].w - 10), cx + 5, baseY, {
        size: 8,
        color: C.slate,
      });
      cx += prnCols[2].w;
      noteLines.forEach((ln, i) => {
        drawText(ln, cx + 5, y - 12.5 - i * 10, { size: 7.7, color: C.slate });
      });

      y -= rowH;
      page.drawLine({
        start: { x: MARGIN_X, y },
        end: { x: MARGIN_X + CONTENT_W, y },
        thickness: 0.5,
        color: C.border,
      });
    }
  }

  // ===== CHÂN TRANG TRÊN MỌI TRANG A4 =====
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;
  pages.forEach((pg, idx) => {
    pg.drawLine({
      start: { x: MARGIN_X, y: 36 },
      end: { x: MARGIN_X + CONTENT_W, y: 36 },
      thickness: 0.7,
      color: C.borderStrong,
    });
    pg.drawText(safeText(REPORT_DISCLAIMER, fBold), {
      x: MARGIN_X,
      y: 23,
      font: fBold,
      size: 7.6,
      color: C.slate,
    });
    const rightTxt = safeText(
      `${appName} · ${report.personName} · Trang ${formatNumber(idx + 1)} / ${formatNumber(totalPages)}`,
      fReg,
    );
    const rw = fReg.widthOfTextAtSize(rightTxt, 7.6);
    pg.drawText(rightTxt, {
      x: MARGIN_X + CONTENT_W - rw,
      y: 23,
      font: fReg,
      size: 7.6,
      color: C.muted,
    });
  });

  return pdfDoc.save();
}
