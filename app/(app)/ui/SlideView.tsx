"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { lockBodyScroll, unlockBodyScroll } from "@/lib/scrollLock";
import { bindOverlayBack } from "@/lib/overlayHistory";
import SubNavBar from "./SubNavBar";
import kit from "./ui-kit.module.css";

const SWIPE_THRESHOLD = 90;

/**
 * Lớp đẩy màn ngang chuẩn app native (push từ phải sang trái + vuốt mép trái để quay lại).
 * Dùng cho màn chi tiết người 0ms ở Hôm nay và Lịch sử (UIDesignSpec §4, §5).
 */
export default function SlideView({
  open,
  onClose,
  backLabel,
  title,
  right,
  children,
}: {
  open: boolean;
  onClose: () => void;
  backLabel: string;
  title: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [dragX, setDragX] = useState(0);
  const dragging = useRef(false);
  const startX = useRef(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (open) {
      setMounted(true);
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    setVisible(false);
    const t = setTimeout(() => {
      setMounted(false);
      setDragX(0);
    }, 260);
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

  function onTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    const x = e.touches[0].clientX;
    const rect = e.currentTarget.getBoundingClientRect();
    // Chỉ kích hoạt vuốt quay lại từ mép trái (32px) để không xung đột với thao tác khác.
    if (x - rect.left <= 32) {
      dragging.current = true;
      startX.current = x;
      setDragX(0);
    }
  }

  function onTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    if (!dragging.current) return;
    const dx = e.touches[0].clientX - startX.current;
    setDragX(dx > 0 ? dx : 0);
  }

  function onTouchEnd() {
    if (!dragging.current) return;
    dragging.current = false;
    const shouldClose = dragX > SWIPE_THRESHOLD;
    setDragX(0);
    if (shouldClose) onClose();
  }

  const panelStyle: React.CSSProperties | undefined =
    dragging.current || dragX > 0
      ? {
          transform: `translate3d(calc(-50% + ${dragX}px), 0, 0)`,
          transition: dragging.current ? "none" : undefined,
        }
      : undefined;

  return (
    <>
      <div
        className={visible ? `${kit.slideBackdrop} ${kit.slideBackdropOn}` : kit.slideBackdrop}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={visible ? `${kit.slidePanel} ${kit.slidePanelOn}` : kit.slidePanel}
        style={panelStyle}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <SubNavBar backLabel={backLabel} onBack={onClose} title={title} right={right} />
        <div className={kit.slideBody}>{children}</div>
      </div>
    </>
  );
}
