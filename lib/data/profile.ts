import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "@/lib/types";

// Tầng truy cập dữ liệu mỏng (lib/data/*) để dễ đổi nguồn khi di động hóa (docs/03).

/** Hồ sơ của người đang đăng nhập (RLS: ai cũng đọc được dòng của chính mình). */
export async function getMyProfile(
  supabase: SupabaseClient,
): Promise<Profile | null> {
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
}
