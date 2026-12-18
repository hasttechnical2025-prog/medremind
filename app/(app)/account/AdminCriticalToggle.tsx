"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import Icon from "../Icon";
import { InsetRow, Switch, useToast } from "../ui";

// Công tắc riêng cho Admin (M3): nhận cảnh báo khi có thuốc quan trọng quá giờ chưa xác nhận.
export default function AdminCriticalToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const { showToast } = useToast();

  async function toggle(next: boolean) {
    setOn(next);
    showToast(
      next
        ? "Đã bật cảnh báo thuốc quan trọng."
        : "Đã tắt cảnh báo thuốc quan trọng.",
    );
    try {
      await createClient().rpc("mr_set_my_prefs", {
        p_large_text: null,
        p_notify_push: null,
        p_notify_telegram: null,
        p_notify_critical_admin: next,
      });
    } catch {
      // Lần tải lại sau sẽ đồng bộ với server.
    }
  }

  return (
    <InsetRow
      icon={<Icon name="alertTri" />}
      iconTone={on ? "bad" : "mute"}
      title="Cảnh báo thuốc quan trọng"
      subtitle="Báo ngay khi quá giờ chưa xác nhận"
      trailing={
        <Switch
          checked={on}
          onChange={toggle}
          aria-label="Cảnh báo thuốc quan trọng"
        />
      }
    />
  );
}
