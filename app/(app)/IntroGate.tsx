"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import styles from "./ui.module.css";

// Màn giới thiệu một lần sau đăng nhập đầu tiên (A9). Lưu trạng thái đã xem theo tài khoản.
export default function IntroGate() {
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  if (!open) return null;

  async function understood() {
    setBusy(true);
    try {
      await createClient().rpc("mr_mark_onboarded");
    } catch {
      // Không chặn người dùng nếu lỗi mạng; sẽ hiện lại lần mở sau.
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <div
      className={styles.introBack}
      role="dialog"
      aria-modal="true"
      aria-label="Giới thiệu"
    >
      <div className={styles.introCard}>
        <h2>Chào bạn</h2>
        <p>
          App này nhắc bạn uống thuốc và ghi lại giờ uống. App không thay lời dặn
          của bác sĩ hoặc dược sĩ.
        </p>
        <button className={styles.go} onClick={understood} disabled={busy}>
          {busy ? "Đang lưu…" : "Tôi đã hiểu"}
        </button>
      </div>
    </div>
  );
}
