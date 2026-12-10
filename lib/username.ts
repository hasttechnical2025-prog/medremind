// Tên đăng nhập -> email định danh nội bộ cho Supabase Auth. Email chỉ là định danh,
// không nhận thư (xem docs/03 mục Auth). Chuẩn hóa chữ thường, chỉ a-z 0-9 . _ -.

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
}

/** Chỉ gọi ở phía server (đọc USERNAME_EMAIL_DOMAIN, không phải NEXT_PUBLIC). */
export function usernameToEmail(username: string): string {
  const domain =
    process.env.USERNAME_EMAIL_DOMAIN?.trim() || "medremind.hasttech.app";
  return `${username}@${domain}`;
}
