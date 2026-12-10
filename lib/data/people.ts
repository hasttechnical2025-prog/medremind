import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CareAccount, Person, PersonCare, PersonOverview } from "@/lib/types";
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

/**
 * Hub "Người uống thuốc" (admin): mỗi người kèm số thuốc đang dùng, tài khoản xác nhận
 * (chủ) và số người theo dõi. Admin RLS cho đọc hết; ghép ở JS để tránh nhiều vòng.
 */
export async function getPeopleOverview(
  supabase: SupabaseClient,
): Promise<PersonOverview[]> {
  const [{ data: people }, { data: meds }, { data: access }, { data: profiles }] =
    await Promise.all([
      supabase
        .from("mr_people")
        .select("id, display_name, owner_profile_id")
        .eq("active", true)
        .order("display_name"),
      supabase.from("mr_medications").select("person_id").eq("active", true),
      supabase.from("mr_person_access").select("person_id"),
      supabase.from("mr_profiles").select("id, username, display_name, active, role"),
    ]);

  const medCount = new Map<string, number>();
  for (const m of (meds as { person_id: string }[] | null) ?? []) {
    medCount.set(m.person_id, (medCount.get(m.person_id) ?? 0) + 1);
  }
  const followerCount = new Map<string, number>();
  for (const a of (access as { person_id: string }[] | null) ?? []) {
    followerCount.set(a.person_id, (followerCount.get(a.person_id) ?? 0) + 1);
  }
  const accById = new Map(
    ((profiles as CareAccount[] | null) ?? []).map((p) => [p.id, p]),
  );

  return (
    (people as
      | { id: string; display_name: string; owner_profile_id: string | null }[]
      | null) ?? []
  ).map((p) => ({
    id: p.id,
    display_name: p.display_name,
    med_count: medCount.get(p.id) ?? 0,
    owner: p.owner_profile_id ? accById.get(p.owner_profile_id) ?? null : null,
    follower_count: followerCount.get(p.id) ?? 0,
  }));
}

/** Chi tiết "Ai lo thuốc cho X" (admin): chủ xác nhận + người theo dõi. */
export async function getPersonCare(
  supabase: SupabaseClient,
  personId: string,
): Promise<PersonCare> {
  const [{ data: person }, { data: access }, { data: profiles }] =
    await Promise.all([
      supabase
        .from("mr_people")
        .select("owner_profile_id")
        .eq("id", personId)
        .maybeSingle(),
      supabase.from("mr_person_access").select("profile_id").eq("person_id", personId),
      supabase.from("mr_profiles").select("id, username, display_name, active, role"),
    ]);

  const accById = new Map(
    ((profiles as CareAccount[] | null) ?? []).map((p) => [p.id, p]),
  );
  const ownerId = (person as { owner_profile_id: string | null } | null)?.owner_profile_id ?? null;
  const followers = ((access as { profile_id: string }[] | null) ?? [])
    .map((a) => accById.get(a.profile_id))
    .filter((a): a is CareAccount => Boolean(a))
    .sort((a, b) => a.display_name.localeCompare(b.display_name, "vi"));

  return {
    owner: ownerId ? accById.get(ownerId) ?? null : null,
    followers,
  };
}

/** Mọi tài khoản không phải admin — để chọn làm chủ xác nhận / người theo dõi có sẵn. */
export async function getCareCandidates(
  supabase: SupabaseClient,
): Promise<CareAccount[]> {
  const { data } = await supabase
    .from("mr_profiles")
    .select("id, username, display_name, active, role")
    .neq("role", "admin")
    .order("display_name");
  return (data as CareAccount[] | null) ?? [];
}
