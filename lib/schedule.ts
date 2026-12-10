// Tính ngày kết thúc và xem trước số lần uống cho form thêm/sửa thuốc (A2).
// Khớp hành vi mr_generate_events: chỉ sinh liều có thời điểm > hiện tại (giờ VN).
// Mọi tính toán ngày ở đây; HIỂN THỊ đi qua lib/format.ts.
import { vnToday } from "./time";

export type Duration =
  | { kind: "long" } // dùng lâu dài
  | { kind: "days"; n: number } // uống trong n ngày
  | { kind: "until"; endDate: string }; // chọn ngày kết thúc (YYYY-MM-DD)

// 1=T2 ... 7=CN (ISO). Chỉ số 0 không dùng.
const DOW_LABEL = ["", "T2", "T3", "T4", "T5", "T6", "T7", "CN"];

/** ISO day-of-week (1=T2..7=CN) của một ngày lịch "YYYY-MM-DD". */
export function isoDow(dateStr: string): number {
  const d = new Date(`${dateStr}T12:00:00Z`);
  const js = d.getUTCDay(); // 0=CN..6=T7
  return js === 0 ? 7 : js;
}

/** Cộng thêm số ngày vào "YYYY-MM-DD", trả "YYYY-MM-DD". */
export function addDaysISO(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Ngày kết thúc: n ngày -> bắt đầu + (n-1); lâu dài -> null; chọn ngày -> ngày đó. */
export function endDateFor(startDate: string, dur: Duration): string | null {
  if (dur.kind === "long") return null;
  if (dur.kind === "until") return dur.endDate || null;
  return addDaysISO(startDate, Math.max(1, Math.floor(dur.n)) - 1);
}

/** "mỗi ngày" hoặc "vào T2, T4, T6". */
export function daysText(days: number[]): string {
  const s = [...new Set(days)].sort((a, b) => a - b);
  if (s.length >= 7) return "mỗi ngày";
  if (s.length === 0) return "chưa chọn ngày";
  return "vào " + s.map((d) => DOW_LABEL[d]).join(", ");
}

/** "08:00:00" (DB time) -> "08:00". */
export function timeToHHmm(t: string): string {
  return t.slice(0, 5);
}

/** "08:00" -> "08:00:00" để ghi vào cột time. */
export function hhmmToTime(hhmm: string): string {
  return hhmm.length === 5 ? `${hhmm}:00` : hhmm;
}

function vnHHmm(now: Date): string {
  const vn = new Date(now.getTime() + 7 * 60 * 60000);
  return `${String(vn.getUTCHours()).padStart(2, "0")}:${String(vn.getUTCMinutes()).padStart(2, "0")}`;
}

export interface Preview {
  endDate: string | null; // null = dùng lâu dài
  kPerDay: number; // số lần mỗi ngày (số giờ nhắc)
  count: number | null; // tổng số lần trong đợt; null khi dùng lâu dài
  remainingToday: number | null; // số lần còn lại hôm nay (null nếu hôm nay không nằm trong lịch)
}

/** Xem trước số lần uống. times: mảng "HH:mm"; days: ISO 1..7. */
export function schedulePreview(opts: {
  startDate: string;
  dur: Duration;
  times: string[];
  days: number[];
  now?: Date;
}): Preview {
  const now = opts.now ?? new Date();
  const times = [...opts.times].sort();
  const endDate = endDateFor(opts.startDate, opts.dur);
  const kPerDay = times.length;
  const today = vnToday(now).iso;
  const nowHHmm = vnHHmm(now);

  const remainingAt = (dateStr: string): number =>
    times.filter((t) => t > nowHHmm).length; // chỉ giờ chưa qua (khớp generate: > now)

  if (endDate === null) {
    let remainingToday: number | null = null;
    if (opts.startDate <= today && opts.days.includes(isoDow(today))) {
      remainingToday = remainingAt(today);
    }
    return { endDate, kPerDay, count: null, remainingToday };
  }

  let count = 0;
  let remainingToday: number | null = null;
  let cur = opts.startDate;
  while (cur <= endDate) {
    if (opts.days.includes(isoDow(cur))) {
      if (cur < today) {
        // quá khứ: không sinh liều
      } else if (cur === today) {
        const rem = remainingAt(cur);
        remainingToday = rem;
        count += rem;
      } else {
        count += kPerDay;
      }
    }
    cur = addDaysISO(cur, 1);
  }
  return { endDate, kPerDay, count, remainingToday };
}
