import type { SupabaseClient } from "@supabase/supabase-js";
import type { Medication, Prescription } from "@/lib/types";

const MED_SELECT =
  "id, person_id, prescription_id, name, dose_text, dose_qty, instructions, appearance, missed_dose_note, is_critical, notes, stock_qty, unit, low_stock_days, start_date, end_date, active, " +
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
