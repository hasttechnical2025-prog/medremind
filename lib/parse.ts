// Chuyển số người dùng nhập (định dạng vi-VN: chấm ngăn nghìn, phẩy thập phân) về số chuẩn
// TRƯỚC khi gửi lên server. Xem CLAUDE.md: ô nhập số chấp nhận cả "1.234,5".
// Chỉ dùng cho ĐẦU VÀO; hiển thị dùng lib/format.ts.

/** "1.234,5" -> 1234.5; "0,5" -> 0.5; "1.5" -> 1.5; "1.234" -> 1234; "" -> null. */
export function parseViNumber(input: string): number | null {
  const s = input.trim();
  if (!s) return null;
  let norm: string;
  if (s.includes(",")) {
    // Có phẩy: phẩy là thập phân, chấm là ngăn nghìn.
    norm = s.replace(/\./g, "").replace(",", ".");
  } else {
    const parts = s.split(".");
    // Không có phẩy: "1.234" (3 số cuối) coi là ngăn nghìn; "1.5" coi là thập phân.
    if (parts.length > 1 && parts[parts.length - 1].length === 3) {
      norm = parts.join("");
    } else {
      norm = s;
    }
  }
  const n = Number(norm);
  return Number.isFinite(n) ? n : null;
}
