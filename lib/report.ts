// Tổng hợp dữ liệu báo cáo tuân thủ dùng thuốc (M4 - docs/07-V1.5-SPEC.md).
// Thuần tính toán từ mr_dose_events, không phán xét y khoa, mọi ngày/giờ/số định dạng qua lib/format.ts.

import { adherenceBadge, type BadgeKind } from "./doseStatus";
import { formatDate, formatDateTime, formatNumber, formatTime } from "./format";
import { vnToday } from "./time";
import type { Instructions } from "./types";

export type ReportRange = "week" | "month";

export const REPORT_DISCLAIMER = "Dữ liệu tự ghi nhận, không phải chẩn đoán.";
export const REPORT_DISCLAIMER_SUB =
  "Ứng dụng chỉ nhắc uống thuốc và ghi lại thời điểm xác nhận; không thay thế tư vấn của bác sĩ hoặc dược sĩ.";

const VN_OFFSET_MIN = 7 * 60;

const INSTR_LABEL: Record<Instructions, string> = {
  before_meal: "Trước ăn",
  after_meal: "Sau ăn",
  with_meal: "Trong bữa ăn",
  empty_stomach: "Lúc đói",
};

export interface ReportDoseInput {
  id: string;
  scheduled_at: string;
  status: "scheduled" | "taken" | "skipped" | "missed";
  taken_at: string | null;
  override_reason?: string | null;
  medication: {
    id: string;
    name: string;
    dose_text: string;
    instructions?: Instructions | null;
    is_critical: boolean;
    as_needed?: boolean;
  };
}

export interface ReportWindow {
  range: ReportRange;
  days: number;
  startDateISO: string; // YYYY-MM-DD (VN)
  endDateISO: string; // YYYY-MM-DD (VN)
  startUTC: string; // ISO UTC (inclusive)
  endUTC: string; // ISO UTC (exclusive)
  rangeLabel: string; // "DD/MM/YYYY – DD/MM/YYYY (30 ngày · Theo tháng)"
}

export interface ReportSummary {
  total: number;
  taken: number;
  onTime: number;
  late: number;
  early: number;
  missed: number;
  takenPct: number;
  onTimePct: number;
  lateEarlyPct: number;
  missedPct: number;
}

export interface ReportMedRow {
  medId: string;
  name: string;
  meta: string;
  isCritical: boolean;
  total: number;
  taken: number;
  onTime: number;
  late: number;
  early: number;
  missed: number;
  takenPct: number;
  onTimePct: number;
}

export interface ReportDayRow {
  dateKey: string; // DD/MM/YYYY
  sortKey: string; // YYYY-MM-DD
  total: number;
  done: number;
  onTime: number;
  lateEarly: number;
  missed: number;
}

export interface ReportDoseRow {
  id: string;
  dateLabel: string; // DD/MM/YYYY
  schedTime: string; // HH:mm
  takenTime: string; // HH:mm hoặc "—"
  medName: string;
  isCritical: boolean;
  statusLabel: string;
  kind: BadgeKind;
}

export interface ReportPrnRow {
  id: string;
  takenLabel: string; // DD/MM/YYYY HH:mm
  medName: string;
  doseText: string;
  note: string;
}

export interface ComplianceReport {
  personId: string;
  personName: string;
  window: ReportWindow;
  generatedAtLabel: string; // DD/MM/YYYY HH:mm
  summary: ReportSummary;
  meds: ReportMedRow[];
  days: ReportDayRow[];
  exceptions: ReportDoseRow[];
  logs: ReportDoseRow[];
  prn: ReportPrnRow[];
}

export function pct(part: number, total: number): number {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

/** Chuẩn hóa tham số range từ URL (chỉ chấp nhận "week" | "month", mặc định "month"). */
export function parseReportRange(value: string | null | undefined): ReportRange {
  return value === "week" ? "week" : "month";
}

/**
 * Tính khung thời gian báo cáo theo giờ Việt Nam (UTC+7):
 * - week: 7 ngày gần nhất tính cả hôm nay.
 * - month: 30 ngày gần nhất tính cả hôm nay.
 */
export function reportWindow(
  range: ReportRange,
  now: Date = new Date(),
): ReportWindow {
  const days = range === "week" ? 7 : 30;
  const { y, m, d, iso: endDateISO } = vnToday(now);
  // 00:00 ngày hôm nay theo giờ VN đổi sang UTC
  const todayStartMs = Date.UTC(y, m - 1, d, 0, 0) - VN_OFFSET_MIN * 60000;
  const startMs = todayStartMs - (days - 1) * 86400000;
  const endMs = todayStartMs + 86400000;

  const startDateISO = vnToday(new Date(startMs)).iso;
  const periodName = range === "week" ? "Theo tuần" : "Theo tháng";
  const rangeLabel = `${formatDate(startDateISO)} – ${formatDate(endDateISO)} (${formatNumber(days)} ngày · ${periodName})`;

  return {
    range,
    days,
    startDateISO,
    endDateISO,
    startUTC: new Date(startMs).toISOString(),
    endUTC: new Date(endMs).toISOString(),
    rangeLabel,
  };
}

/** Tổng hợp báo cáo tuân thủ từ danh sách sự kiện uống thuốc trong kỳ. */
export function buildComplianceReport(opts: {
  personId: string;
  personName: string;
  range: ReportRange;
  doses: ReportDoseInput[];
  now?: Date;
}): ComplianceReport {
  const now = opts.now ?? new Date();
  const win = reportWindow(opts.range, now);
  const startMs = new Date(win.startUTC).getTime();
  const endMs = new Date(win.endUTC).getTime();

  // Lọc đúng cửa sổ thời gian và sắp xếp mới nhất trước.
  const inRange = opts.doses
    .filter((d) => {
      if (d.status !== "taken" && d.status !== "missed") return false;
      const t = new Date(d.scheduled_at).getTime();
      return t >= startMs && t < endMs;
    })
    .sort(
      (a, b) =>
        new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime(),
    );

  let onTime = 0;
  let late = 0;
  let early = 0;
  let missed = 0;

  const medMap = new Map<
    string,
    {
      medId: string;
      name: string;
      doseText: string;
      instr: string | null;
      isCritical: boolean;
      onTime: number;
      late: number;
      early: number;
      missed: number;
      schedTimes: Set<string>;
    }
  >();

  const dayMap = new Map<string, ReportDayRow>();
  const logs: ReportDoseRow[] = [];
  const exceptions: ReportDoseRow[] = [];
  const prn: ReportPrnRow[] = [];

  for (const d of inRange) {
    if (!d.medication) continue;

    // Thuốc dùng khi cần (M2): tách riêng, không gộp vào mẫu số tuân thủ lịch cố định.
    if (d.medication.as_needed) {
      if (d.status !== "taken") continue;
      const takenTs = d.taken_at ?? d.scheduled_at;
      const reason = d.override_reason?.trim();
      prn.push({
        id: d.id,
        takenLabel: formatDateTime(takenTs),
        medName: d.medication.name,
        doseText: d.medication.dose_text,
        note: reason ? `Admin ghi đè: ${reason}` : "—",
      });
      continue;
    }

    const badge = adherenceBadge(d.status, d.scheduled_at, d.taken_at);
    const kind = badge.kind;
    if (kind === "ok") onTime++;
    else if (kind === "late") late++;
    else if (kind === "due") early++;
    else if (kind === "bad") missed++;

    // Theo thuốc
    let m = medMap.get(d.medication.id);
    if (!m) {
      m = {
        medId: d.medication.id,
        name: d.medication.name,
        doseText: d.medication.dose_text,
        instr: d.medication.instructions
          ? INSTR_LABEL[d.medication.instructions] ?? null
          : null,
        isCritical: Boolean(d.medication.is_critical),
        onTime: 0,
        late: 0,
        early: 0,
        missed: 0,
        schedTimes: new Set<string>(),
      };
      medMap.set(d.medication.id, m);
    }
    if (kind === "ok") m.onTime++;
    else if (kind === "late") m.late++;
    else if (kind === "due") m.early++;
    else if (kind === "bad") m.missed++;
    const schedHHmm = formatTime(d.scheduled_at);
    m.schedTimes.add(schedHHmm);

    // Theo ngày (giờ VN)
    const vnDay = vnToday(new Date(d.scheduled_at)).iso;
    const dateLabel = formatDate(d.scheduled_at);
    let day = dayMap.get(vnDay);
    if (!day) {
      day = {
        dateKey: dateLabel,
        sortKey: vnDay,
        total: 0,
        done: 0,
        onTime: 0,
        lateEarly: 0,
        missed: 0,
      };
      dayMap.set(vnDay, day);
    }
    day.total++;
    if (kind === "bad") {
      day.missed++;
    } else {
      day.done++;
      if (kind === "ok") day.onTime++;
      else day.lateEarly++;
    }

    // Dòng chi tiết
    const row: ReportDoseRow = {
      id: d.id,
      dateLabel,
      schedTime: schedHHmm,
      takenTime: d.taken_at ? formatTime(d.taken_at) : "—",
      medName: d.medication.name,
      isCritical: Boolean(d.medication.is_critical),
      statusLabel: badge.label,
      kind,
    };
    logs.push(row);
    if (kind !== "ok") {
      exceptions.push(row);
    }
  }

  const total = onTime + late + early + missed;
  const taken = onTime + late + early;
  const summary: ReportSummary = {
    total,
    taken,
    onTime,
    late,
    early,
    missed,
    takenPct: pct(taken, total),
    onTimePct: pct(onTime, total),
    lateEarlyPct: pct(late + early, total),
    missedPct: pct(missed, total),
  };

  const meds: ReportMedRow[] = [...medMap.values()]
    .map((m) => {
      const mTotal = m.onTime + m.late + m.early + m.missed;
      const mTaken = m.onTime + m.late + m.early;
      const times = [...m.schedTimes].sort().join(", ");
      const metaParts = [m.doseText, m.instr, times].filter(Boolean);
      return {
        medId: m.medId,
        name: m.name,
        meta: metaParts.join(" · "),
        isCritical: m.isCritical,
        total: mTotal,
        taken: mTaken,
        onTime: m.onTime,
        late: m.late,
        early: m.early,
        missed: m.missed,
        takenPct: pct(mTaken, mTotal),
        onTimePct: pct(m.onTime, mTotal),
      };
    })
    .sort((a, b) => {
      if (a.isCritical !== b.isCritical) return a.isCritical ? -1 : 1;
      if (a.takenPct !== b.takenPct) return a.takenPct - b.takenPct;
      return a.name.localeCompare(b.name, "vi");
    });

  const days = [...dayMap.values()].sort((a, b) =>
    b.sortKey.localeCompare(a.sortKey),
  );

  return {
    personId: opts.personId,
    personName: opts.personName,
    window: win,
    generatedAtLabel: formatDateTime(now),
    summary,
    meds,
    days,
    exceptions,
    logs,
    prn,
  };
}
