"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { resetBodyScroll } from "@/lib/scrollLock";

function ScrollResetInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const key = `${pathname}?${searchParams.toString()}`;

  useEffect(() => {
    resetBodyScroll();
    window.scrollTo(0, 0);
  }, [key]);

  return null;
}

/**
 * Mỗi lần đổi tab/trang (kể cả query ?p=...): mở khóa cuộn nếu còn kẹt từ overlay cũ
 * và cuộn về đầu trang.
 */
export default function ScrollTop() {
  return (
    <Suspense fallback={null}>
      <ScrollResetInner />
    </Suspense>
  );
}
