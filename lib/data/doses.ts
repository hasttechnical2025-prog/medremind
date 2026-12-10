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
