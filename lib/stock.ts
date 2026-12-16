// Tính tồn kho thuốc cho M1 (màn Theo dõi thuốc + "còn n" trong danh sách + nhắc mua).
// KHỚP với RPC mr_claim_low_stock trong migration: mức tiêu thụ/ngày = dose_qty *
// (tổng số ngày/tuần của các lịch đang bật) / 7; "sắp hết" khi số ngày đủ dùng <= low_stock_days.
// App chỉ hiện con số, KHÔNG tư vấn liều. HIỂN THỊ đi qua lib/format.ts.
import { addDaysISO } from "./schedule";
import type { Medication } from "./types";

export type StockLevel = "ok" | "low" | "none";

export interface StockInfo {
  level: StockLevel;
  perDay: number; // mức tiêu thụ ước lượng mỗi ngày (0 nếu không có lịch)
  daysLeft: number | null; // số ngày còn đủ dùng (null nếu chưa nhập kho hoặc không có lịch)
  untilISO: string | null; // ngày dự kiến hết (null nếu không ước lượng được)
}

/** Mức tiêu thụ ước lượng mỗi ngày từ liều mỗi lần và các lịch đang bật. */
export function dosesPerDay(med: Pick<Medication, "dose_qty" | "schedules">): number {
  const weekly = (med.schedules ?? [])
    .filter((s) => s.active)
    .reduce((sum, s) => sum + (s.days_of_week?.length ?? 0), 0);
  return (med.dose_qty * weekly) / 7;
}

/** Trạng thái tồn kho của một thuốc so với hôm nay (ISO "YYYY-MM-DD"). */
export function stockStatus(
  med: Pick<Medication, "dose_qty" | "stock_qty" | "low_stock_days" | "schedules">,
  todayISO: string,
): StockInfo {
  const perDay = dosesPerDay(med);
  if (med.stock_qty == null) {
    return { level: "none", perDay, daysLeft: null, untilISO: null };
  }
  if (perDay <= 0) {
    // Có kho nhưng không có lịch (không ước lượng được số ngày) — chỉ hiện số, coi là đủ.
    return { level: "ok", perDay, daysLeft: null, untilISO: null };
  }
  const daysLeft = Math.floor(med.stock_qty / perDay);
  const level: StockLevel = daysLeft <= med.low_stock_days ? "low" : "ok";
  return { level, perDay, daysLeft, untilISO: addDaysISO(todayISO, daysLeft) };
}
