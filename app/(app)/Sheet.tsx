"use client";

import { useEffect } from "react";
import styles from "./ui.module.css";

/** Bảng chọn trượt lên từ dưới (bottom sheet) dùng chung cho mọi ô chọn phức tạp.
 *  Chỉ hiện khi open=true. Bấm nền hoặc Esc để đóng. */
export default function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <>
      <div className={styles.sheetBack} onClick={onClose} aria-hidden />
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-label={title}>
        {title ? <div className={styles.sheetTitle}>{title}</div> : null}
        {children}
      </div>
    </>
  );
}
