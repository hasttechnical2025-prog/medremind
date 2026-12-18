import type { SupabaseClient } from "@supabase/supabase-js";
import type { DoseEvent } from "@/lib/types";
import type { ReportDoseInput } from "@/lib/report";
import { vnTodayRangeUTC } from "@/lib/time";

const DOSE_SELECT =
  "id, schedule_id, scheduled_at, status, taken_at, confirmed_by, confirmed_at, override_reason, " +
  "medication:mr_medications(id, name, dose_text, appearance, is_critical, missed_dose_note, as_needed, min_interval_minutes)";

const REPORT_DOSE_SELECT =
  "id, scheduled_at, status, taken_at, override_reason, " +
  "medication:mr_medications(id, name, dose_text, instructions, is_critical, as_needed)";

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

/**
 * Các lần đã uống (status = 'taken') trong 36 giờ gần đây theo medication_id,
 * dùng cho cảnh báo khoảng cách tối thiểu C8 trên thuốc có lịch.
 */
export async function getRecentTakenByPeople(
  supabase: SupabaseClient,
  personIds: string[],
): Promise<Record<string, string[]>> {
  const map: Record<string, string[]> = {};
  if (!personIds.length) return map;
  const sinceISO = new Date(Date.now() - 36 * 3600 * 1000).toISOString();
  const { data } = await supabase
    .from("mr_dose_events")
    .select("medication_id, taken_at, scheduled_at")
    .in("person_id", personIds)
    .eq("status", "taken")
    .gte("scheduled_at", sinceISO)
    .order("scheduled_at", { ascending: false });

  for (const row of (data as { medication_id: string; taken_at: string | null; scheduled_at: string }[] | null) ?? []) {
    const ts = row.taken_at ?? row.scheduled_at;
    (map[row.medication_id] ??= []).push(ts);
  }
  return map;
}

/** Sự kiện uống thuốc trong một khoảng [startISO, endISO) để dựng Báo cáo tuân thủ (M4). */
export async function getReportDoses(
  supabase: SupabaseClient,
  personId: string,
  startISO: string,
  endISO: string,
): Promise<ReportDoseInput[]> {
  const { data } = await supabase
    .from("mr_dose_events")
    .select(REPORT_DOSE_SELECT)
    .eq("person_id", personId)
    .in("status", ["taken", "missed"])
    .gte("scheduled_at", startISO)
    .lt("scheduled_at", endISO)
    .order("scheduled_at", { ascending: false })
    .limit(2000);
  return (data as unknown as ReportDoseInput[] | null) ?? [];
}
