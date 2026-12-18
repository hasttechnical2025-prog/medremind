import type { ReactNode } from "react";
import kit from "./ui-kit.module.css";

/** Thanh nút Hủy/Lưu cố định sát đáy cho các màn Modal Form (ẩn BottomNav). */
export default function StickyFooter({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={[kit.stickyFooter, className].filter(Boolean).join(" ")}>
      {children}
    </div>
  );
}
