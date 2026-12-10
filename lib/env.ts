// Cấu hình theo từng bản triển khai (mỗi gia đình một bản) đi qua biến môi trường.
// KHÔNG viết cứng tên/màu/liên hệ của riêng nhà nào trong mã (xem docs/06).

/** Màu nhấn mặc định (khớp --acc trong design/tokens.css). */
export const DEFAULT_ACCENT = "#0F766E";

/** Cấu hình thương hiệu đọc được ở client (chỉ biến NEXT_PUBLIC_*). */
export const brand = {
  appName: process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Nhắc uống thuốc",
  shortName: process.env.NEXT_PUBLIC_APP_SHORT_NAME?.trim() || "Nhắc thuốc",
  accent: process.env.NEXT_PUBLIC_ACCENT_COLOR?.trim() || DEFAULT_ACCENT,
  supportText:
    process.env.NEXT_PUBLIC_SUPPORT_TEXT?.trim() ||
    "Quên mật khẩu? Nhờ quản trị viên cấp lại.",
} as const;

/** true khi bản này dùng màu khác mặc định -> cần tiêm biến --acc (xem app/layout.tsx). */
export const hasCustomAccent = brand.accent.toLowerCase() !== DEFAULT_ACCENT.toLowerCase();
