"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth";
import { vnTimeOnDateToISO } from "@/lib/time";
import { notifyRecipient, type NotifyRecipient } from "@/lib/notify";
import { reminderPush, reminderTelegram } from "@/lib/messages";

// Công cụ admin trong Lịch sử (Pha 3): sửa giờ uống, hủy xác nhận (hoàn tồn kho), gửi lại nhắc.
// Chạy ở server với service role sau khi xác minh JWT là admin (CLAUDE.md quy tắc 2).

const PROFILE_COLS = "id, notify_push, notify_telegram, telegram_chat_id";

/** Admin sửa GIỜ UỐNG của một liều đã uống (giữ nguyên ngày của liều). */
export async function editTaken(fd: FormData): Promise<void> {
  const { admin } = await assertAdmin();
  const id = String(fd.get("event_id") ?? "").trim();
  const hhmm = String(fd.get("hhmm") ?? "").trim();
  if (!id || !/^\d{2}:\d{2}$/.test(hhmm)) return;

  const { data: ev } = await admin
    .from("mr_dose_events")
    .select("scheduled_at, status")
    .eq("id", id)
    .maybeSingle();
  const row = ev as { scheduled_at: string; status: string } | null;
  if (!row || row.status !== "taken") return;

  const takenISO = vnTimeOnDateToISO(row.scheduled_at, hhmm);
  if (new Date(takenISO).getTime() > Date.now() + 5 * 60000) return; // không cho giờ tương lai

  await admin.from("mr_dose_events").update({ taken_at: takenISO }).eq("id", id);
  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/history/report");
}

/**
 * Admin GHI ĐÃ UỐNG (bổ sung lịch sử) cho liều đã bị đánh dấu bỏ lỡ:
 * dùng khi người dùng đã uống thực tế nhưng quên bấm xác nhận trong app.
 * Đi qua RPC mr_confirm_doses để cập nhật trạng thái và trừ tồn kho nguyên tử.
 */
export async function markMissedTaken(fd: FormData): Promise<void> {
  const { supabase, admin } = await assertAdmin();
  const id = String(fd.get("event_id") ?? "").trim();
  const hhmm = String(fd.get("hhmm") ?? "").trim();
  if (!id || !/^\d{2}:\d{2}$/.test(hhmm)) return;

  const { data: ev } = await admin
    .from("mr_dose_events")
    .select("scheduled_at, status")
    .eq("id", id)
    .maybeSingle();
  const row = ev as { scheduled_at: string; status: string } | null;
  if (!row || row.status !== "missed") return;

  const takenISO = vnTimeOnDateToISO(row.scheduled_at, hhmm);
  if (new Date(takenISO).getTime() > Date.now() + 5 * 60000) return;

  const { error } = await supabase.rpc("mr_confirm_doses", {
    p_event_ids: [id],
    p_taken_at: takenISO,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/history/report");
  revalidatePath("/meds/stock");
}

/** Admin HỦY XÁC NHẬN: liều trở lại chưa uống (bỏ lỡ nếu đã quá giờ) và HOÀN LẠI tồn kho. */
export async function cancelConfirm(fd: FormData): Promise<void> {
  const { admin } = await assertAdmin();
  const id = String(fd.get("event_id") ?? "").trim();
  if (!id) return;

  const { data: ev } = await admin
    .from("mr_dose_events")
    .select("medication_id, status, scheduled_at, medication:mr_medications(dose_qty, stock_qty)")
    .eq("id", id)
    .maybeSingle();
  const row = ev as {
    medication_id: string;
    status: string;
    scheduled_at: string;
    medication: { dose_qty: number; stock_qty: number | null } | null;
  } | null;
  if (!row || row.status !== "taken") return;

  const nextStatus = new Date(row.scheduled_at).getTime() > Date.now() ? "scheduled" : "missed";
  await admin
    .from("mr_dose_events")
    .update({ status: nextStatus, taken_at: null, confirmed_by: null, confirmed_at: null })
    .eq("id", id);

  // Hoàn lại tồn kho đã trừ khi xác nhận (chỉ khi thuốc có theo dõi tồn kho).
  const med = row.medication;
  if (med && med.stock_qty != null) {
    await admin
      .from("mr_medications")
      .update({ stock_qty: med.stock_qty + med.dose_qty })
      .eq("id", row.medication_id);
  }
  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/history/report");
  revalidatePath("/meds/stock");
}

/** Admin GỬI LẠI NHẮC cho một khung giờ: gửi ngay tới chủ tài khoản (hoặc mọi admin nếu không có chủ). */
export async function resendReminder(fd: FormData): Promise<void> {
  const { admin } = await assertAdmin();
  const id = String(fd.get("event_id") ?? "").trim();
  if (!id) return;

  const { data: ev } = await admin
    .from("mr_dose_events")
    .select("person_id, scheduled_at")
    .eq("id", id)
    .maybeSingle();
  const row = ev as { person_id: string; scheduled_at: string } | null;
  if (!row) return;

  // Các thuốc CHƯA uống của đúng người + đúng khung giờ.
  const { data: medRows } = await admin
    .from("mr_dose_events")
    .select("medication:mr_medications(name, dose_text)")
    .eq("person_id", row.person_id)
    .eq("scheduled_at", row.scheduled_at)
    .in("status", ["scheduled", "missed"]);
  const meds = ((medRows as unknown as { medication: { name: string; dose_text: string } | null }[]) ?? [])
    .map((m) => m.medication)
    .filter((m): m is { name: string; dose_text: string } => !!m);
  if (!meds.length) return;

  const { data: person } = await admin
    .from("mr_people")
    .select("display_name, owner_profile_id")
    .eq("id", row.person_id)
    .maybeSingle();
  const p = person as { display_name: string; owner_profile_id: string | null } | null;
  if (!p) return;

  // Người nhận: chủ tài khoản; nếu không có chủ thì mọi admin (quyết định v1).
  let recipients: NotifyRecipient[] = [];
  if (p.owner_profile_id) {
    const { data } = await admin.from("mr_profiles").select(PROFILE_COLS).eq("id", p.owner_profile_id).maybeSingle();
    if (data) recipients = [data as NotifyRecipient];
  } else {
    const { data } = await admin
      .from("mr_profiles")
      .select(PROFILE_COLS)
      .eq("role", "admin")
      .eq("active", true);
    recipients = (data as NotifyRecipient[]) ?? [];
  }
  if (!recipients.length) return;

  const group = {
    personId: row.person_id,
    personName: p.display_name,
    ownerHasMultiplePeople: true, // gửi tay: luôn ghi rõ tên người
    scheduledAtISO: row.scheduled_at,
    reminderNo: 1, // dùng mẫu "Đến giờ uống thuốc"
    maxRepeats: 0,
    meds,
  };
  const content = { push: reminderPush(group), telegram: reminderTelegram(group) };
  for (const r of recipients) await notifyRecipient(admin, r, content);
  revalidatePath("/history");
}
