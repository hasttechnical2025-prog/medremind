import type { ReactNode } from "react";
import kit from "./ui-kit.module.css";

/** Thanh nút Hủy/Lưu cố định sát đáy cho các màn Modal Form (nền tràn 100%, ruột max 480px). */
export default function StickyFooter({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={[kit.stickyFooter, className].filter(Boolean).join(" ")}>
      <div className={kit.stickyFooterInner}>{children}</div>
    </div>
  );
}
