"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { clearCache } from "@/lib/clientCache";
import Icon from "./Icon";
import styles from "./ui.module.css";

export default function LogoutButton() {
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function out() {
    setBusy(true);
    clearCache();
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <button className={styles.logoutBtn} onClick={out} disabled={busy}>
      <Icon name="logout" />
      {busy ? "Đang đăng xuất…" : "Đăng xuất"}
    </button>
  );
}
