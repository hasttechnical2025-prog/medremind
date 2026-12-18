import type { ReactNode } from "react";
import kit from "./ui-kit.module.css";

/** Khối danh sách bo tròn chuẩn Grouped Inset List (UIDesignSpec §5, Nhóm 3). */
export default function InsetGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={[kit.insetGroup, className].filter(Boolean).join(" ")}>
      {children}
    </div>
  );
}
