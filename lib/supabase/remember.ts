import type { CookieOptions } from "@supabase/ssr";

// Nối ô "Giữ đăng nhập trên máy này": tick (mặc định) = nhớ lâu dài; bỏ tick = chỉ
// đăng nhập tạm, đóng trình duyệt là hết. Lựa chọn lưu ở cookie REMEMBER_COOKIE.

/** Cookie ghi nhớ lựa chọn. "0" = không giữ (đăng nhập tạm); khác = giữ. */
export const REMEMBER_COOKIE = "mr-remember";

/** Mặc định GIỮ đăng nhập khi chưa có cookie (tương thích người đã đăng nhập trước đây). */
export function rememberFromValue(value: string | undefined): boolean {
  return value !== "0";
}

/**
 * Khi KHÔNG giữ đăng nhập: bỏ maxAge/expires để cookie phiên trở thành cookie
 * "theo phiên trình duyệt" — đóng trình duyệt/app là hết đăng nhập. Khi giữ: để nguyên.
 * Không làm thay đổi object options gốc.
 */
export function applyRemember(
  options: CookieOptions,
  remember: boolean,
): CookieOptions {
  if (remember) return options;
  // Đừng đụng vào lệnh XÓA cookie (đăng xuất: maxAge<=0 hoặc expires đã qua) —
  // để nguyên thì trình duyệt mới xóa đúng, tránh còn sót cookie rỗng.
  if (typeof options.maxAge === "number" && options.maxAge <= 0) return options;
  if (
    options.expires instanceof Date &&
    options.expires.getTime() <= Date.now()
  ) {
    return options;
  }
  const next: CookieOptions = { ...options };
  delete next.maxAge;
  delete next.expires;
  return next;
}
