"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { clearCache } from "@/lib/clientCache";
import Icon from "./Icon";
import { Button } from "./ui";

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
    <Button
      variant="danger"
      icon={<Icon name="logout" />}
      onClick={out}
      disabled={busy}
    >
      {busy ? "Đang đăng xuất…" : "Đăng xuất"}
    </Button>
  );
}
