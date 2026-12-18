// Bộ đếm khóa cuộn body (ref-counted) cho Sheet & SlideView.
// Tránh lỗi kẹt document.body.style.overflow = "hidden" khi nhiều overlay chồng nhau
// hoặc khi chuyển trang lúc overlay đang mở.

let lockCount = 0;

export function lockBodyScroll(): void {
  if (typeof document === "undefined") return;
  lockCount += 1;
  if (lockCount === 1) {
    document.body.style.overflow = "hidden";
  }
}

export function unlockBodyScroll(): void {
  if (typeof document === "undefined") return;
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    document.body.style.overflow = "";
  }
}

/** Mở khóa cưỡng bức khi chuyển route (chống kẹt cuộn tuyệt đối). */
export function resetBodyScroll(): void {
  if (typeof document === "undefined") return;
  lockCount = 0;
  document.body.style.overflow = "";
}
