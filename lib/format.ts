// Module DUY NHẤT để định dạng hiển thị (xem CLAUDE.md "Quy tắc định dạng hiển thị").
// Cấm tự ghép chuỗi ngày/số ở nơi khác. Luôn vi-VN + Asia/Ho_Chi_Minh.
//
// Lưu trữ/API giữ chuẩn máy: ngày "YYYY-MM-DD", thời điểm ISO 8601 UTC, số dùng dấu chấm thập phân.
// Chỉ gọi các hàm dưới đây khi HIỂN THỊ cho người dùng (app, Telegram, thông báo lỗi, xuất file).

const TZ = "Asia/Ho_Chi_Minh";
const LOCALE = "vi-VN";

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Chấp nhận Date, chuỗi ISO 8601, hoặc chuỗi ngày "YYYY-MM-DD". */
export type DateInput = Date | string | number;

function toDate(input: DateInput): Date {
  if (input instanceof Date) return input;
  if (typeof input === "number") return new Date(input);
  // "YYYY-MM-DD" là NGÀY LỊCH thuần, không kèm múi giờ: cố định trưa UTC để tránh
  // lệch ngày khi đổi sang Asia/Ho_Chi_Minh.
  const m = DATE_ONLY.exec(input);
  if (m) return new Date(`${input}T12:00:00Z`);
  return new Date(input);
}

const dateFmt = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const timeFmt = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const weekdayFmt = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TZ,
  weekday: "long",
});

const numberFmt = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 3 });

/** 2026-12-09 -> "09/12/2026". Luôn đủ 4 chữ số năm, luôn DD/MM/YYYY. */
export function formatDate(input: DateInput): string {
  return dateFmt.format(toDate(input));
}

/** -> "HH:mm" 24h theo giờ Việt Nam. */
export function formatTime(input: DateInput): string {
  return timeFmt.format(toDate(input));
}

/** -> "DD/MM/YYYY HH:mm" 24h theo giờ Việt Nam. */
export function formatDateTime(input: DateInput): string {
  return `${formatDate(input)} ${formatTime(input)}`;
}

/**
 * Thứ trong tuần kiểu "Thứ Tư", "Chủ Nhật" (viết hoa đầu, dùng cho header Hôm nay/Lịch sử).
 * Intl vi-VN trả về "Thứ Tư" / "Chủ Nhật".
 */
export function formatWeekday(input: DateInput): string {
  const w = weekdayFmt.format(toDate(input));
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/** Header "Thứ Tư, 09/12/2026". */
export function formatLongDate(input: DateInput): string {
  return `${formatWeekday(input)}, ${formatDate(input)}`;
}

/** 1234 -> "1.234"; 1234.5 -> "1.234,5"; dấu chấm ngăn nghìn, dấu phẩy thập phân. */
export function formatNumber(value: number): string {
  return numberFmt.format(value);
}
