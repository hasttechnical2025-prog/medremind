import { diffMinutes } from "./time";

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
