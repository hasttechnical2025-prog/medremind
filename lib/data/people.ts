import type { SupabaseClient } from "@supabase/supabase-js";
import type { Person } from "@/lib/types";

/** Danh sách người dùng thuốc mà tài khoản hiện tại xem được (RLS lọc sẵn theo vai trò). */
export async function getViewablePeople(
  supabase: SupabaseClient,
): Promise<Person[]> {
  const { data } = await supabase
    .from("mr_people")
    .select("id, display_name")
    .eq("active", true)
    .order("display_name");
  return (data as Person[] | null) ?? [];
}
