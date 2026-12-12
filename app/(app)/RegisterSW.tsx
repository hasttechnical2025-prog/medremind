"use client";

import { useEffect } from "react";

// Đăng ký service worker (/sw.js) khi mở app, để máy sẵn sàng nhận thông báo đẩy.
// Việc XIN QUYỀN và đăng ký thiết bị vẫn do người dùng bấm tay trong tab Tài khoản.
export default function RegisterSW() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Không chặn app nếu đăng ký thất bại; tab Tài khoản sẽ báo trạng thái.
    });
  }, []);
  return null;
}
