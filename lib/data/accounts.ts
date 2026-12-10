import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountRow, Person, Role } from "@/lib/types";

/**
 * Danh sách tài khoản cho admin: vai trò, trạng thái khóa, người làm chủ, người được xem.
 * Dùng client gắn JWT admin (RLS cho admin đọc hết). Ghép ở JS để tránh nhiều vòng.
 */
export async function listAccounts(
  supabase: SupabaseClient,
): Promise<AccountRow[]> {
  const [{ data: profiles }, { data: people }, { data: access }] =
    await Promise.all([
      supabase
        .from("mr_profiles")
        .select("id, username, display_name, role, active")
        .order("role")
        .order("display_name"),
      supabase.from("mr_people").select("id, display_name, owner_profile_id"),
      supabase.from("mr_person_access").select("person_id, profile_id"),
    ]);

  const peopleRows =
    (people as
      | { id: string; display_name: string; owner_profile_id: string | null }[]
      | null) ?? [];
  const accessRows =
    (access as { person_id: string; profile_id: string }[] | null) ?? [];
  const nameOf = new Map(peopleRows.map((p) => [p.id, p.display_name]));

  return (
    (profiles as
      | {
          id: string;
          username: string;
          display_name: string;
          role: Role;
          active: boolean;
        }[]
      | null) ?? []
  ).map((pr) => ({
    ...pr,
    owns: peopleRows
      .filter((p) => p.owner_profile_id === pr.id)
      .map((p) => ({ id: p.id, display_name: p.display_name })),
    views: accessRows
      .filter((a) => a.profile_id === pr.id)
      .map((a) => ({ id: a.person_id, display_name: nameOf.get(a.person_id) ?? "?" })),
  }));
}

/** Mọi người dùng thuốc (admin) — để gán chủ / quyền xem. */
export async function listAllPeople(
  supabase: SupabaseClient,
): Promise<(Person & { owner_profile_id: string | null })[]> {
  const { data } = await supabase
    .from("mr_people")
    .select("id, display_name, owner_profile_id")
    .eq("active", true)
    .order("display_name");
  return (
    (data as
      | (Person & { owner_profile_id: string | null })[]
      | null) ?? []
  );
}
