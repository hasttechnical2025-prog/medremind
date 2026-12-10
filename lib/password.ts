// Mật khẩu tạm cho tài khoản mới / cấp lại. >= 8 ký tự, bỏ ký tự dễ nhầm (0 O 1 l I).
// Chỉ trả về MỘT LẦN trong response, không lưu, không log (docs/03).
import { randomInt } from "node:crypto";

// Bỏ: 0 O o, 1 l I. Giữ ký tự dễ đọc cho người lớn tuổi.
const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateTempPassword(length = 10): string {
  const n = Math.max(8, length);
  let out = "";
  for (let i = 0; i < n; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}
