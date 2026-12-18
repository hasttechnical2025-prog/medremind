import { cache } from "react";
import type { Profile, NotifyPrefs } from "@/lib/types";
import { createClient } from "@/lib/supabase/server";

// Tầng truy cập dữ liệu mỏng (lib/data/*) để dễ đổi nguồn khi di động hóa (docs/03).

/** Hồ sơ của người đang đăng nhập (RLS: ai cũng đọc được dòng của chính mình).
 *  Bọc React cache(): layout và page trong cùng một request chỉ gọi một lần
 *  (tránh gọi auth.getUser + truy vấn hồ sơ lặp mỗi lần chuyển trang -> nhanh hơn). */
export const getMyProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("mr_profiles")
    .select("id, username, display_name, role, active, large_text, onboarded_at")
    .eq("id", user.id)
    .maybeSingle();
  return (data as Profile | null) ?? null;
});

/** Tùy chọn kênh thông báo của người đang đăng nhập (RLS: đọc dòng của chính mình). */
export const getMyNotifyPrefs = cache(async (): Promise<NotifyPrefs | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("mr_profiles")
    .select("notify_push, notify_telegram, notify_critical_admin, telegram_chat_id")
    .eq("id", user.id)
    .maybeSingle();
  if (!data) return null;
  const row = data as {
    notify_push: boolean;
    notify_telegram: boolean;
    notify_critical_admin: boolean;
    telegram_chat_id: number | null;
  };
  return {
    notify_push: row.notify_push,
    notify_telegram: row.notify_telegram,
    notify_critical_admin: row.notify_critical_admin,
    telegram_connected: row.telegram_chat_id != null,
  };
});
