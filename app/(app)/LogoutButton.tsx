"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import styles from "./ui.module.css";

export default function LogoutButton() {
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function out() {
    setBusy(true);
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      className={`${styles.sec} ${styles.secDng}`}
      onClick={out}
      disabled={busy}
    >
      {busy ? "Đang đăng xuất…" : "Đăng xuất"}
    </button>
  );
}
