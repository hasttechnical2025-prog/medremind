"use client";

import { useEffect } from "react";

// Áp dụng "Chữ lớn" (A8) lên <html> để biến --scale có hiệu lực toàn app (xem globals.css).
export default function ApplyLargeText({ value }: { value: boolean }) {
  useEffect(() => {
    const el = document.documentElement;
    if (value) el.setAttribute("data-large-text", "true");
    else el.removeAttribute("data-large-text");
  }, [value]);
  return null;
}
