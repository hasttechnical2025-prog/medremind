"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Mỗi lần đổi tab/trang: cuộn về đầu trang, không giữ vị trí cuộn của tab trước.
 * (Next App Router đôi khi không tự reset cuộn khi các trang chung layout.)
 */
export default function ScrollTop() {
  const pathname = usePathname();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
