import type { SupabaseClient } from "@supabase/supabase-js";
import type { AsNeededMed, Medication, Prescription } from "@/lib/types";

const MED_SELECT =
  "id, person_id, prescription_id, name, dose_text, dose_qty, instructions, appearance, missed_dose_note, is_critical, as_needed, max_per_day, min_interval_minutes, notes, stock_qty, unit, low_stock_days, start_date, end_date, until_empty, active, " +
  "schedules:mr_schedules(id, time_of_day, days_of_week, active)";

/** Thuốc đang dùng của một người (admin/chủ/follower xem được theo RLS), kèm lịch. */
export async function getMedsForPerson(
  supabase: SupabaseClient,
  personId: string,
): Promise<Medication[]> {
  const { data } = await supabase
    .from("mr_medications")
    .select(MED_SELECT)
    .eq("person_id", personId)
    .eq("active", true)
    .order("name");
  return (data as Medication[] | null) ?? [];
}

/** Một thuốc theo id (để sửa). */
export async function getMed(
  supabase: SupabaseClient,
  id: string,
): Promise<Medication | null> {
  const { data } = await supabase
    .from("mr_medications")
    .select(MED_SELECT)
    .eq("id", id)
    .maybeSingle();
  return (data as Medication | null) ?? null;
}

/** Một thuốc kèm tên người uống, cho màn "Theo dõi thuốc" (gộp mọi người). */
export interface StockMed extends Medication {
  person_name: string;
}

/**
 * Mọi thuốc đang dùng của những người mà tài khoản được xem (admin thấy tất cả), kèm tên
 * người và lịch — để tính "còn n / sắp hết" ở màn Theo dõi thuốc. Chỉ đọc.
 */
export async function getStockOverview(supabase: SupabaseClient): Promise<StockMed[]> {
  const { data } = await supabase
    .from("mr_medications")
    .select(MED_SELECT + ", person:mr_people(display_name)")
    .eq("active", true)
    .order("name");
  type Row = Medication & { person: { display_name: string } | null };
  return ((data as Row[] | null) ?? []).map((m) => ({
    ...m,
    person_name: m.person?.display_name ?? "",
  }));
}

/** Đơn thuốc đang hoạt động của một người. */
export async function getPrescriptionsForPerson(
  supabase: SupabaseClient,
  personId: string,
): Promise<Prescription[]> {
  const { data } = await supabase
    .from("mr_prescriptions")
    .select("id, person_id, title, issued_on, issuer, notes, active")
    .eq("person_id", personId)
    .eq("active", true)
    .order("issued_on", { ascending: false });
  return (data as Prescription[] | null) ?? [];
}

export async function getPrescription(
  supabase: SupabaseClient,
  id: string,
): Promise<Prescription | null> {
  const { data } = await supabase
    .from("mr_prescriptions")
    .select("id, person_id, title, issued_on, issuer, notes, active")
    .eq("id", id)
    .maybeSingle();
  return (data as Prescription | null) ?? null;
}

/**
 * Thuốc dùng khi cần (as_needed = true) của nhiều người kèm các lần đã uống trong 48h gần đây,
 * dùng cho màn Hôm nay (M2: tính số lần trong ngày UTC+7 và kiểm tra khoảng cách tối thiểu).
 */
export async function getAsNeededByPeople(
  supabase: SupabaseClient,
  personIds: string[],
): Promise<Record<string, AsNeededMed[]>> {
  const map: Record<string, AsNeededMed[]> = {};
  for (const id of personIds) map[id] = [];
  if (!personIds.length) return map;

  const { data: meds } = await supabase
    .from("mr_medications")
    .select(
      "id, person_id, name, dose_text, appearance, is_critical, max_per_day, min_interval_minutes, unit, stock_qty",
    )
    .in("person_id", personIds)
    .eq("active", true)
    .eq("as_needed", true)
    .order("name");

  type MedRow = Omit<AsNeededMed, "recent_taken">;
  const list = (meds as MedRow[] | null) ?? [];
  if (!list.length) return map;

  const sinceISO = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
  const { data: events } = await supabase
    .from("mr_dose_events")
    .select("medication_id, taken_at, scheduled_at")
    .in(
      "medication_id",
      list.map((m) => m.id),
    )
    .eq("status", "taken")
    .gte("scheduled_at", sinceISO)
    .order("scheduled_at", { ascending: false });

  const takenByMed = new Map<string, string[]>();
  for (const ev of (events as { medication_id: string; taken_at: string | null; scheduled_at: string }[] | null) ?? []) {
    const ts = ev.taken_at ?? ev.scheduled_at;
    const arr = takenByMed.get(ev.medication_id);
    if (arr) arr.push(ts);
    else takenByMed.set(ev.medication_id, [ts]);
  }

  for (const m of list) {
    (map[m.person_id] ??= []).push({
      ...m,
      recent_taken: takenByMed.get(m.id) ?? [],
    });
  }
  return map;
}

/** Danh sách tên thuốc đã từng nhập trong gia đình (không trùng, dùng cho gợi ý nhanh). */
export async function getFamilyMedNames(
  supabase: SupabaseClient,
): Promise<string[]> {
  const { data } = await supabase
    .from("mr_medications")
    .select("name")
    .order("created_at", { ascending: false })
    .limit(100);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of (data as { name: string }[] | null) ?? []) {
    const clean = r.name.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}
