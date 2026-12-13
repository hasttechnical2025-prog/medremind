import { diffMinutes } from "./time";
import { formatTime } from "./format";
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

/** Buổi trong ngày theo giờ VN (0-23), dùng làm nhãn phụ cho khung giờ. */
export function buoiLabel(hour: number): string {
  if (hour < 11) return "Sáng";
  if (hour < 14) return "Trưa";
  if (hour < 18) return "Chiều";
  return "Tối";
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
