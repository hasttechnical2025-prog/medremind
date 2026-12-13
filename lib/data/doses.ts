import type { SupabaseClient } from "@supabase/supabase-js";
import type { DoseEvent } from "@/lib/types";
import { vnTodayRangeUTC } from "@/lib/time";

const DOSE_SELECT =
  "id, scheduled_at, status, taken_at, confirmed_by, confirmed_at, " +
  "medication:mr_medications(id, name, dose_text, appearance, is_critical, missed_dose_note)";

/** Các liều trong ngày hôm nay (giờ VN) của một người. */
export async function getTodayDoses(
  supabase: SupabaseClient,
  personId: string,
): Promise<DoseEvent[]> {
  const { startISO, endISO } = vnTodayRangeUTC();
  const { data } = await supabase
    .from("mr_dose_events")
    .select(DOSE_SELECT)
    .eq("person_id", personId)
    .gte("scheduled_at", startISO)
    .lt("scheduled_at", endISO)
    .order("scheduled_at");
  return (data as unknown as DoseEvent[] | null) ?? [];
}

/** Liều hôm nay (giờ VN) của NHIỀU người cùng lúc, gom theo person_id. */
export async function getTodayDosesByPeople(
  supabase: SupabaseClient,
  personIds: string[],
): Promise<Record<string, DoseEvent[]>> {
  const map: Record<string, DoseEvent[]> = {};
  for (const id of personIds) map[id] = [];
  if (!personIds.length) return map;
  const { startISO, endISO } = vnTodayRangeUTC();
  const { data } = await supabase
    .from("mr_dose_events")
    .select(`${DOSE_SELECT}, person_id`)
    .in("person_id", personIds)
    .gte("scheduled_at", startISO)
    .lt("scheduled_at", endISO)
    .order("scheduled_at");
  for (const row of (data ?? []) as unknown as (DoseEvent & { person_id: string })[]) {
    (map[row.person_id] ??= []).push(row);
  }
  return map;
}

/** Lịch sử: các liều đã uống hoặc bỏ lỡ, mới nhất trước. */
export async function getHistory(
  supabase: SupabaseClient,
  personId: string,
  limit = 300,
): Promise<DoseEvent[]> {
  const { data } = await supabase
    .from("mr_dose_events")
    .select(DOSE_SELECT)
    .eq("person_id", personId)
    .in("status", ["taken", "missed"])
    .order("scheduled_at", { ascending: false })
    .limit(limit);
  return (data as unknown as DoseEvent[] | null) ?? [];
}

/** Lịch sử của NHIỀU người cùng lúc, gom theo person_id (mỗi người tối đa `limit` lần). */
export async function getHistoryByPeople(
  supabase: SupabaseClient,
  personIds: string[],
  limit = 300,
): Promise<Record<string, DoseEvent[]>> {
  const map: Record<string, DoseEvent[]> = {};
  for (const id of personIds) map[id] = [];
  await Promise.all(
    personIds.map(async (id) => {
      map[id] = await getHistory(supabase, id, limit);
    }),
  );
  return map;
}

/** Tải lại một số liều theo id (sau khi xác nhận, để hiện trạng thái thật). */
export async function getDosesByIds(
  supabase: SupabaseClient,
  ids: string[],
): Promise<DoseEvent[]> {
  if (!ids.length) return [];
  const { data } = await supabase
    .from("mr_dose_events")
    .select(DOSE_SELECT)
    .in("id", ids);
  return (data as unknown as DoseEvent[] | null) ?? [];
}
