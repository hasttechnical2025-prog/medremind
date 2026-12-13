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
    if (next) document.documentElement.setAttribute("data-large-text", "true");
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
    <div className={styles.cardGroup}>
      <label className={`${styles.setRow} ${styles.setRowTight}`}>
        <span className={styles.setLead}>
          <span className={styles.setT}>Chữ lớn</span>
          <span className={styles.setS}>Phóng to toàn bộ chữ cho dễ đọc</span>
        </span>
        <input
          type="checkbox"
          checked={on}
          disabled={busy}
          onChange={(e) => toggle(e.target.checked)}
        />
        <span
          className={on ? `${styles.switch} ${styles.switchOn}` : styles.switch}
          aria-hidden="true"
        />
      </label>
    </div>
  );
}
