// Múi giờ Việt Nam cố định UTC+7 (không có DST). Lưu UTC (timestamptz), tính ngày theo
// Asia/Ho_Chi_Minh. KHÔNG dùng giờ máy chủ để suy ra ngày (xem CLAUDE.md quy tắc 5).
// Chỉ tính toán ở đây; mọi HIỂN THỊ đi qua lib/format.ts.

const VN_OFFSET_MIN = 7 * 60;

/** Ngày "hôm nay" theo giờ VN. m: 1-12. iso: "YYYY-MM-DD". */
export function vnToday(now: Date = new Date()): {
  y: number;
  m: number;
  d: number;
  iso: string;
} {
  const vn = new Date(now.getTime() + VN_OFFSET_MIN * 60000);
  const y = vn.getUTCFullYear();
  const m = vn.getUTCMonth() + 1;
  const d = vn.getUTCDate();
  const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return { y, m, d, iso };
}

/** Khoảng [đầu ngày, cuối ngày) của hôm nay theo giờ VN, trả về chuỗi ISO UTC. */
export function vnTodayRangeUTC(now: Date = new Date()): {
  startISO: string;
  endISO: string;
} {
  const { y, m, d } = vnToday(now);
  // VN 00:00 = UTC 00:00 cùng ngày lịch trừ đi 7 giờ.
  const start = new Date(Date.UTC(y, m - 1, d, 0, 0) - VN_OFFSET_MIN * 60000);
  const end = new Date(start.getTime() + 24 * 60 * 60000);
  return { startISO: start.toISOString(), endISO: end.toISOString() };
}

/** Giờ "HH:mm" của hôm nay (giờ VN) -> chuỗi ISO UTC để gửi lên server. */
export function vnTimeTodayToISO(hhmm: string, now: Date = new Date()): string {
  const { y, m, d } = vnToday(now);
  const [hh, mm] = hhmm.split(":").map((x) => Number(x));
  const utc = new Date(Date.UTC(y, m - 1, d, hh, mm) - VN_OFFSET_MIN * 60000);
  return utc.toISOString();
}

/**
 * Giờ "HH:mm" (giờ VN) đặt vào ĐÚNG NGÀY (giờ VN) của một thời điểm tham chiếu -> ISO UTC.
 * Dùng khi admin sửa giờ uống trong Lịch sử: giữ nguyên ngày của liều, chỉ đổi giờ.
 */
export function vnTimeOnDateToISO(refISO: string, hhmm: string): string {
  const { y, m, d } = vnToday(new Date(refISO));
  const [hh, mm] = hhmm.split(":").map((x) => Number(x));
  const utc = new Date(Date.UTC(y, m - 1, d, hh, mm) - VN_OFFSET_MIN * 60000);
  return utc.toISOString();
}

/** Số phút lệch giữa lúc uống và lịch (dương = trễ, âm = sớm). */
export function diffMinutes(takenISO: string, scheduledISO: string): number {
  return Math.round(
    (new Date(takenISO).getTime() - new Date(scheduledISO).getTime()) / 60000,
  );
}
