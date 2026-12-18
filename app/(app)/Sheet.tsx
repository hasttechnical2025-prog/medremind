"use client";

import { useEffect, useRef, useState } from "react";
import { lockBodyScroll, unlockBodyScroll } from "@/lib/scrollLock";
import { bindOverlayBack } from "@/lib/overlayHistory";
import styles from "./ui.module.css";

// Kéo xuống quá ngưỡng này (px) thì coi như muốn đóng.
const CLOSE_THRESHOLD = 110;

/** Bảng chọn trượt lên từ dưới (bottom sheet) dùng chung cho mọi ô chọn phức tạp.
 *  Trượt lên khi mở, trượt xuống khi đóng (giữ trong DOM tới khi xong hoạt họa).
 *  Có thanh nắm ở đầu: kéo xuống để đóng. Bấm nền hoặc Esc cũng đóng. */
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
  // mounted: còn trong DOM (kể cả lúc chạy hoạt họa đóng). visible: đã mở (để trượt lên).
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [dragY, setDragY] = useState(0);
  const dragging = useRef(false);
  const startY = useRef(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (open) {
      // Mở: mount rồi bật visible ở frame kế để CSS chạy transition trượt lên.
      setMounted(true);
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    // Đóng: tắt visible (trượt xuống), chờ hết hoạt họa rồi gỡ khỏi DOM.
    setVisible(false);
    const t = setTimeout(() => {
      setMounted(false);
      setDragY(0);
    }, 240);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    lockBodyScroll();
    const unbindBack = bindOverlayBack(() => onCloseRef.current());
    return () => {
      unbindBack();
      unlockBodyScroll();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted) return null;

  function onTouchStart(e: React.TouchEvent) {
    dragging.current = true;
    startY.current = e.touches[0].clientY;
  }
  function onTouchMove(e: React.TouchEvent) {
    if (!dragging.current) return;
    const dy = e.touches[0].clientY - startY.current;
    setDragY(dy > 0 ? dy : 0); // chỉ cho kéo xuống
  }
  function onTouchEnd() {
    dragging.current = false;
    const shouldClose = dragY > CLOSE_THRESHOLD;
    setDragY(0); // trả về vị trí (hoặc để class trượt xuống khi đóng)
    if (shouldClose) onClose();
  }

  // Trong lúc kéo: bám theo ngón tay (tắt transition). Thả ra: để transition bật về/đóng.
  const sheetStyle: React.CSSProperties | undefined = dragging.current
    ? { transform: `translateY(${dragY}px)`, transition: "none" }
    : dragY
      ? { transform: `translateY(${dragY}px)` }
      : undefined;

  return (
    <>
      <div
        className={`${styles.sheetBack} ${visible ? styles.sheetBackOn : ""}`}
        onClick={onClose}
        aria-hidden
      />
      <div
        className={`${styles.sheet} ${visible ? styles.sheetOn : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={sheetStyle}
      >
        <div
          className={styles.sheetHandle}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <span className={styles.sheetGrab} aria-hidden="true" />
          {title ? <div className={styles.sheetTitle}>{title}</div> : null}
        </div>
        {children}
      </div>
    </>
  );
}
