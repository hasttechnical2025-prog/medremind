"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@/lib/types";

/**
 * Tải ngầm (idle prefetch) các tab gốc ngay sau khi màn đầu tiên ổn định.
 * Kết hợp với staleTimes ở next.config.mjs và Vercel region hnd1 (Tokyo) để lần chạm
 * đầu tiên sang Lịch sử / Người uống / Tài khoản cũng chuyển tức thì như app native.
 */
export default function TabPrefetcher({ role }: { role: Role }) {
  const router = useRouter();

  useEffect(() => {
    const routes =
      role === "admin"
        ? ["/", "/history", "/meds", "/account"]
        : ["/", "/history", "/account"];

    const run = () => {
      for (const href of routes) {
        router.prefetch(href);
      }
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(run, { timeout: 1500 });
      return () => win.cancelIdleCallback?.(id);
    }
    const t = setTimeout(run, 400);
    return () => clearTimeout(t);
  }, [role, router]);

  return null;
}
