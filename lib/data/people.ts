import { cache } from "react";
import type { Person } from "@/lib/types";
import { createClient } from "@/lib/supabase/server";

/** Danh sách người dùng thuốc mà tài khoản hiện tại xem được (RLS lọc sẵn theo vai trò).
 *  Bọc React cache(): chỉ truy vấn một lần mỗi request dù layout và page cùng gọi. */
export const getViewablePeople = cache(async (): Promise<Person[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("mr_people")
    .select("id, display_name")
    .eq("active", true)
    .order("display_name");
  return (data as Person[] | null) ?? [];
});
