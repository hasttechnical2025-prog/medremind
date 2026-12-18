import { diffMinutes } from "./time";
import { formatNumber, formatTime } from "./format";
import type { DoseEvent } from "./types";

export type BadgeKind = "ok" | "late" | "due" | "bad" | "mute";

/**
 * Nhãn tuân thủ cho Lịch sử: Đúng giờ / Trễ X phút / Sớm X phút / Bỏ lỡ.
 * Cửa sổ "đúng giờ" là ±30 phút (khớp bản mẫu design/ui-prototype.html).
 */
export function adherenceBadge(
  status: string,
  scheduledAt: string,
  takenAt: string | null,
): { label: string; kind: BadgeKind } {
  if (status === "missed" || !takenAt) return { label: "Bỏ lỡ", kind: "bad" };
  const d = diffMinutes(takenAt, scheduledAt);
  if (Math.abs(d) <= 30) return { label: "Đúng giờ", kind: "ok" };
  if (d > 0) return { label: `Trễ ${d} phút`, kind: "late" };
  return { label: `Sớm ${-d} phút`, kind: "due" };
}

/** Mức tóm tắt tuân thủ của một người trong tab Lịch sử. */
export type HistoryLevel = "bad" | "warn" | "ok" | "none";

export interface HistorySummary {
  level: HistoryLevel;
  total: number; // số lần đã ghi trong cửa sổ
  ok: number;
  late: number;
  early: number;
  missed: number;
  label: string;
  windowDays: number;
}

/**
 * Tóm tắt tuân thủ trong N ngày gần đây (mặc định 30), để hiện trên đầu thẻ Lịch sử.
 * Chỉ ĐẾM các sự kiện đã ghi (đúng giờ / trễ / sớm / bỏ lỡ) — không phán xét y khoa.
 */
export function adherenceSummary(
  doses: MinimalDose[],
  now: Date = new Date(),
  windowDays = 30,
): HistorySummary {
  const startMs = now.getTime() - windowDays * 86400000;
  let ok = 0;
  let late = 0;
  let early = 0;
  let missed = 0;
  for (const d of doses) {
    if (new Date(d.scheduled_at).getTime() < startMs) continue;
    const kind = adherenceBadge(d.status, d.scheduled_at, d.taken_at).kind;
    if (kind === "bad") missed++;
    else if (kind === "late") late++;
    else if (kind === "due") early++;
    else if (kind === "ok") ok++;
  }
  const total = ok + late + early + missed;

  let level: HistoryLevel;
  if (total === 0) level = "none";
  else if (missed > 0) level = "bad";
  else if (late > 0 || early > 0) level = "warn";
  else level = "ok";

  let label: string;
  if (level === "none") label = `Chưa có lần nào trong ${windowDays} ngày`;
  else if (level === "ok") label = "Đúng giờ tất cả";
  else {
    const parts: string[] = [];
    if (missed > 0) parts.push(`Bỏ lỡ ${missed}`);
    if (late > 0) parts.push(`Trễ ${late}`);
    if (early > 0) parts.push(`Sớm ${early}`);
    label = parts.join(" · ");
  }

  return { level, total, ok, late, early, missed, label, windowDays };
}

/** Buổi trong ngày theo giờ VN (0-23). key dùng cho màu/biểu tượng, label là chữ hiển thị. */
export type BuoiKey = "sang" | "trua" | "chieu" | "toi";

export function buoiInfo(hour: number): { key: BuoiKey; label: string } {
  if (hour < 11) return { key: "sang", label: "Sáng" };
  if (hour < 14) return { key: "trua", label: "Trưa" };
  if (hour < 18) return { key: "chieu", label: "Chiều" };
  return { key: "toi", label: "Tối" };
}

/** Nhãn buổi (chữ) theo giờ VN. */
export function buoiLabel(hour: number): string {
  return buoiInfo(hour).label;
}

/**
 * Trạng thái xác nhận của một khung giờ (slot) ở tab Hôm nay, quyết định cách bấm:
 * - done: mọi liều đã uống.
 * - due: ĐÚNG GIỜ (đã tới giờ, trong ±30') -> MỘT CHẠM xác nhận.
 * - early: còn SỚM (chưa tới giờ) -> phải qua một bước xác nhận phụ.
 * - late: MUỘN (quá giờ >30', chưa tới mốc bỏ lỡ) -> phải qua bước phụ.
 * - missed: BỎ LỠ (quá mốc missed_after, hoặc đã đánh dấu missed) -> KHÔNG có nút
 *   (chống uống bù; admin sửa trong Lịch sử nếu cần).
 */
export type ConfirmState = "done" | "due" | "early" | "late" | "missed";

export function slotConfirmState(
  scheduledAt: string,
  doses: MinimalDose[],
  now: Date = new Date(),
  missedAfterMin = 120,
): ConfirmState {
  if (doses.length > 0 && doses.every((d) => d.status === "taken")) return "done";
  const diff = (now.getTime() - new Date(scheduledAt).getTime()) / 60000;
  const pending = doses.filter((d) => d.status !== "taken");
  if (pending.some((d) => d.status === "missed") || diff > missedAfterMin) return "missed";
  if (diff < 0) return "early";
  if (diff <= LATE_AFTER_MIN) return "due";
  return "late";
}

/** Mức trạng thái "hôm nay" của một người, để hiện trên thẻ danh sách tab Hôm nay. */
export type TodayLevel = "late" | "due" | "upcoming" | "done";

export interface TodayStatus {
  level: TodayLevel;
  total: number; // số liều cần theo dõi (đã uống + chưa xác nhận), không tính 'skipped'
  done: number; // số liều đã xác nhận
  remaining: number; // số liều chưa xác nhận
  label: string; // câu mô tả ngắn, đã định dạng giờ DD/MM theo lib/format
}

// Quá mốc này (phút) mà chưa xác nhận thì coi là "Trễ" (khớp cửa sổ ±30' của adherenceBadge).
const LATE_AFTER_MIN = 30;

type MinimalDose = Pick<DoseEvent, "scheduled_at" | "status" | "taken_at">;

function doseLevel(d: MinimalDose, nowMs: number): "late" | "due" | "upcoming" {
  if (d.status === "missed") return "late";
  const diff = (nowMs - new Date(d.scheduled_at).getTime()) / 60000;
  if (diff > LATE_AFTER_MIN) return "late";
  if (diff >= 0) return "due";
  return "upcoming";
}

/**
 * Tổng hợp trạng thái hôm nay của một người từ danh sách liều trong ngày.
 * Mức nặng nhất quyết định: Trễ/Bỏ lỡ > Đến giờ > Sắp tới > Đã xong.
 */
export function personTodayStatus(
  doses: MinimalDose[],
  now: Date = new Date(),
): TodayStatus {
  const nowMs = now.getTime();
  const done = doses.filter((d) => d.status === "taken").length;
  const pending = doses.filter(
    (d) => d.status === "scheduled" || d.status === "missed",
  );
  const remaining = pending.length;
  const total = done + remaining;

  if (remaining === 0) {
    return {
      level: "done",
      total,
      done,
      remaining,
      label: total === 0 ? "Không có liều hôm nay" : "Đã uống đủ hôm nay",
    };
  }

  const severity: Record<"late" | "due" | "upcoming", number> = {
    late: 0,
    due: 1,
    upcoming: 2,
  };
  // Mức nặng nhất trong các liều chưa xác nhận.
  let level: "late" | "due" | "upcoming" = "upcoming";
  for (const d of pending) {
    const lv = doseLevel(d, nowMs);
    if (severity[lv] < severity[level]) level = lv;
  }
  // Giờ sớm nhất trong các liều thuộc mức nặng nhất đó.
  let whenISO: string | null = null;
  for (const d of pending) {
    if (doseLevel(d, nowMs) !== level) continue;
    if (whenISO === null || d.scheduled_at < whenISO) whenISO = d.scheduled_at;
  }

  const t = whenISO ? formatTime(whenISO) : "";
  const more = remaining > 1 ? `, còn ${remaining} loại` : "";
  let label: string;
  if (level === "late")
    label = remaining === 1 ? `Trễ — ${t} chưa xác nhận` : `Trễ — ${t}${more}`;
  else if (level === "due") label = `Đến giờ — ${t}${more}`;
  else label = `Sắp tới — ${t}${more}`;

  return { level, total, done, remaining, label };
}

/** Tóm tắt ngữ cảnh cho thẻ đầu màn chi tiết Hôm nay (tránh hiểu lầm cữ sắp tới là quên uống). */
export interface TodayHeroSummary {
  tone: "ok" | "due" | "bad";
  lead: string;
  sub: string | null;
}

function earliestISO(list: MinimalDose[]): string {
  let min = list[0].scheduled_at;
  for (let i = 1; i < list.length; i++) {
    if (list[i].scheduled_at < min) min = list[i].scheduled_at;
  }
  return min;
}

export function todayHeroSummary(
  doses: MinimalDose[],
  now: Date = new Date(),
  missedAfterMin = 120,
): TodayHeroSummary {
  const active = doses.filter(
    (d) =>
      d.status === "taken" ||
      d.status === "scheduled" ||
      d.status === "missed",
  );
  const total = active.length;
  const done = active.filter((d) => d.status === "taken").length;

  if (total === 0) {
    return { tone: "ok", lead: "Hôm nay không có lịch uống thuốc", sub: null };
  }
  if (done === total) {
    return { tone: "ok", lead: "Đã uống đủ hôm nay", sub: null };
  }

  const nowMs = now.getTime();
  const late: MinimalDose[] = [];
  const due: MinimalDose[] = [];
  const missed: MinimalDose[] = [];
  const upcoming: MinimalDose[] = [];

  for (const d of active) {
    if (d.status === "taken") continue;
    const diff = (nowMs - new Date(d.scheduled_at).getTime()) / 60000;
    if (d.status === "missed" || diff > missedAfterMin) missed.push(d);
    else if (diff > LATE_AFTER_MIN) late.push(d);
    else if (diff >= 0) due.push(d);
    else upcoming.push(d);
  }

  if (late.length > 0) {
    const t = formatTime(earliestISO(late));
    const parts: string[] = [];
    if (late.length > 1) parts.push(`${formatNumber(late.length)} loại quá giờ`);
    if (missed.length > 0) parts.push(`${formatNumber(missed.length)} loại bỏ lỡ`);
    if (upcoming.length > 0) parts.push(`Cữ tới ${formatTime(earliestISO(upcoming))}`);
    return {
      tone: "bad",
      lead: `Trễ cữ ${t} chưa xác nhận`,
      sub: parts.length ? parts.join(" · ") : `Còn ${formatNumber(total - done)} loại hôm nay`,
    };
  }

  if (due.length > 0) {
    const t = formatTime(earliestISO(due));
    const subParts = [`${formatNumber(due.length)} loại cần xác nhận`];
    if (upcoming.length > 0) subParts.push(`Cữ tới ${formatTime(earliestISO(upcoming))}`);
    return {
      tone: "due",
      lead: `Đến giờ uống · ${t}`,
      sub: subParts.join(" · "),
    };
  }

  if (missed.length > 0) {
    if (upcoming.length > 0) {
      const t = formatTime(earliestISO(upcoming));
      return {
        tone: "bad",
        lead: `${formatNumber(missed.length)} loại bỏ lỡ · Cữ tới ${t}`,
        sub: `Còn ${formatNumber(upcoming.length)} loại sắp tới hôm nay`,
      };
    }
    return {
      tone: "bad",
      lead: `Đã uống ${formatNumber(done)}/${formatNumber(total)} · ${formatNumber(missed.length)} loại bỏ lỡ`,
      sub: "Hết cữ thuốc hôm nay",
    };
  }

  // Mọi cữ tới giờ đều đã uống xong, chỉ còn cữ chưa đến giờ.
  const t = formatTime(earliestISO(upcoming));
  return {
    tone: "ok",
    lead: `Cữ tiếp theo lúc ${t}`,
    sub: `Còn ${formatNumber(upcoming.length)} loại hôm nay`,
  };
}
