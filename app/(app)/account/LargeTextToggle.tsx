"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import Icon from "../Icon";
import { InsetGroup, InsetRow, Switch } from "../ui";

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
    <InsetGroup>
      <InsetRow
        icon={<Icon name="eye" />}
        title="Chữ lớn"
        subtitle="Phóng to toàn bộ chữ cho dễ đọc"
        trailing={
          <Switch
            checked={on}
            disabled={busy}
            onChange={toggle}
            aria-label="Bật chữ lớn"
          />
        }
      />
    </InsetGroup>
  );
}
