"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import styles from "../ui.module.css";

// Công tắc "Chữ lớn" (A8): lưu theo tài khoản qua RPC mr_set_my_prefs, áp dụng ngay trên máy này.
export default function LargeTextToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle(next: boolean) {
    setOn(next);
    if (next)
      document.documentElement.setAttribute("data-large-text", "true");
    else document.documentElement.removeAttribute("data-large-text");
    setBusy(true);
    try {
      await createClient().rpc("mr_set_my_prefs", {
        p_large_text: next,
        p_notify_push: null,
        p_notify_telegram: null,
      });
    } catch {
      // Giữ nguyên trạng thái hiển thị; lần tải lại sau sẽ đồng bộ với server.
    }
    setBusy(false);
  }

  return (
    <div
      className={styles.hrow}
      style={{ flexDirection: "column", gap: "0.5rem" }}
    >
      <div className={styles.mn}>Hiển thị</div>
      <label
        className={styles.sl}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
          minHeight: 44,
        }}
      >
        <input
          type="checkbox"
          className={styles.check}
          checked={on}
          disabled={busy}
          onChange={(e) => toggle(e.target.checked)}
        />
        Chữ lớn
      </label>
      <div className={styles.md}>
        App chỉ nhắc và ghi lại. App không thay lời dặn của bác sĩ hoặc dược sĩ.
      </div>
    </div>
  );
}
