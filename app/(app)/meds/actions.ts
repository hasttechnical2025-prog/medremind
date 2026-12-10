"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth";
import { parseViNumber } from "@/lib/parse";
import { endDateFor, hhmmToTime, type Duration } from "@/lib/schedule";
import type { Instructions } from "@/lib/types";

export type FormState = { error: string | null };

const INSTR: Instructions[] = ["before_meal", "after_meal", "with_meal", "empty_stomach"];

function readDuration(fd: FormData): Duration {
  const kind = String(fd.get("dur_kind") ?? "long");
  if (kind === "days") {
    const n = Number(fd.get("dur_n") ?? 0);
    return { kind: "days", n: Number.isFinite(n) && n > 0 ? Math.floor(n) : 1 };
  }
  if (kind === "until") {
    return { kind: "until", endDate: String(fd.get("dur_end") ?? "") };
  }
  return { kind: "long" };
}

async function regenerate(admin: Awaited<ReturnType<typeof assertAdmin>>["admin"]) {
  await admin.rpc("mr_generate_events", { p_days_ahead: 14 });
}

/** Sau khi ghi: xóa bộ đệm phía client (Router Cache) cho toàn app rồi chuyển trang,
 *  để danh sách/Hôm nay không hiện bản cũ còn trong đệm (staleTimes). */
function finishTo(path: string): never {
  revalidatePath("/", "layout");
  redirect(path);
}

/** Thêm/sửa thuốc + lịch, rồi sinh lại liều. */
export async function saveMed(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin } = await assertAdmin();

  const id = String(fd.get("id") ?? "").trim() || null;
  const personId = String(fd.get("person_id") ?? "").trim();
  const name = String(fd.get("name") ?? "").trim();
  if (!personId) return { error: "Thiếu người dùng thuốc." };
  if (!name) return { error: "Nhập tên thuốc." };

  const times = [...new Set(fd.getAll("times").map((t) => String(t)).filter(Boolean))].sort();
  if (times.length === 0) return { error: "Thêm ít nhất một giờ nhắc." };

  const daysRaw = fd.getAll("days").map((d) => Number(d)).filter((n) => n >= 1 && n <= 7);
  const days = daysRaw.length ? [...new Set(daysRaw)].sort((a, b) => a - b) : [1, 2, 3, 4, 5, 6, 7];

  const startDate = String(fd.get("start_date") ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { error: "Ngày bắt đầu không hợp lệ." };
  const endDate = endDateFor(startDate, readDuration(fd));

  const instrRaw = String(fd.get("instructions") ?? "");
  const instructions = INSTR.includes(instrRaw as Instructions) ? (instrRaw as Instructions) : null;
  const doseQty = parseViNumber(String(fd.get("dose_qty") ?? "")) ?? 1;
  const stockRaw = String(fd.get("stock_qty") ?? "").trim();
  const stockQty = stockRaw ? parseViNumber(stockRaw) : null;
  const rxId = String(fd.get("prescription_id") ?? "").trim() || null;

  const row = {
    person_id: personId,
    prescription_id: rxId,
    name,
    dose_text: String(fd.get("dose_text") ?? "").trim() || "1 viên",
    dose_qty: doseQty,
    instructions,
    appearance: String(fd.get("appearance") ?? "").trim() || null,
    missed_dose_note: String(fd.get("missed_dose_note") ?? "").trim() || null,
    is_critical: fd.get("is_critical") != null,
    notes: String(fd.get("notes") ?? "").trim() || null,
    stock_qty: stockQty,
    start_date: startDate,
    end_date: endDate,
    active: true,
  };

  let medId = id;
  if (id) {
    const { error } = await admin.from("mr_medications").update(row).eq("id", id);
    if (error) return { error: "Lưu thuốc thất bại." };
    await admin.from("mr_schedules").delete().eq("medication_id", id);
  } else {
    const { data, error } = await admin
      .from("mr_medications")
      .insert(row)
      .select("id")
      .single();
    if (error || !data) return { error: "Lưu thuốc thất bại." };
    medId = data.id as string;
  }

  const { error: sErr } = await admin.from("mr_schedules").insert(
    times.map((t) => ({
      medication_id: medId,
      time_of_day: hhmmToTime(t),
      days_of_week: days,
      active: true,
    })),
  );
  if (sErr) return { error: "Lưu lịch nhắc thất bại." };

  await regenerate(admin);
  finishTo(`/meds?p=${personId}`);
}

/** Ngừng thuốc (active=false), giữ lịch sử. Sinh lại để bỏ liều tương lai chưa nhắc. */
export async function stopMed(fd: FormData): Promise<void> {
  const { admin } = await assertAdmin();
  const id = String(fd.get("id") ?? "").trim();
  const personId = String(fd.get("person_id") ?? "").trim();
  if (id) {
    await admin.from("mr_medications").update({ active: false }).eq("id", id);
    await regenerate(admin);
  }
  finishTo(`/meds?p=${personId}`);
}

/** Xóa HẲN thuốc — chỉ khi chưa có liều ĐÃ UỐNG. Nếu đã có lịch sử uống, chuyển sang Ngừng
 *  (an toàn lâm sàng: không bao giờ xóa lịch sử uống). UI chỉ hiện nút này khi an toàn. */
export async function deleteMed(fd: FormData): Promise<void> {
  const { admin } = await assertAdmin();
  const id = String(fd.get("id") ?? "").trim();
  const personId = String(fd.get("person_id") ?? "").trim();
  if (id) {
    const { count } = await admin
      .from("mr_dose_events")
      .select("id", { count: "exact", head: true })
      .eq("medication_id", id)
      .eq("status", "taken");
    if (count && count > 0) {
      await admin.from("mr_medications").update({ active: false }).eq("id", id);
    } else {
      // CASCADE tự xóa lịch + các liều chưa uống của thuốc này.
      await admin.from("mr_medications").delete().eq("id", id);
    }
    await regenerate(admin);
  }
  finishTo(personId ? `/meds?p=${personId}` : "/meds");
}

/** Xóa đơn thuốc. Thuốc trong đơn KHÔNG mất — FK đặt prescription_id = NULL (chuyển "Không thuộc đơn"). */
export async function deletePrescription(fd: FormData): Promise<void> {
  const { admin } = await assertAdmin();
  const id = String(fd.get("id") ?? "").trim();
  const personId = String(fd.get("person_id") ?? "").trim();
  if (id) {
    await admin.from("mr_prescriptions").delete().eq("id", id);
  }
  finishTo(personId ? `/meds?p=${personId}` : "/meds");
}

/** Xóa HẲN người uống thuốc + TOÀN BỘ thuốc, lịch, lịch sử uống (CASCADE). Rất nặng:
 *  UI bắt gõ đúng tên để xác nhận. */
export async function deletePerson(fd: FormData): Promise<void> {
  const { admin } = await assertAdmin();
  const id = String(fd.get("id") ?? "").trim();
  if (id) {
    await admin.from("mr_people").delete().eq("id", id);
  }
  finishTo("/meds");
}

/** Tạo/sửa đơn thuốc (metadata + nhóm). */
export async function savePrescription(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin } = await assertAdmin();
  const id = String(fd.get("id") ?? "").trim() || null;
  const personId = String(fd.get("person_id") ?? "").trim();
  const title = String(fd.get("title") ?? "").trim();
  if (!personId) return { error: "Thiếu người dùng thuốc." };
  if (!title) return { error: "Nhập tiêu đề đơn." };

  const issuedOn = String(fd.get("issued_on") ?? "").trim();
  const row = {
    person_id: personId,
    title,
    issued_on: /^\d{4}-\d{2}-\d{2}$/.test(issuedOn) ? issuedOn : undefined,
    issuer: String(fd.get("issuer") ?? "").trim() || null,
    notes: String(fd.get("notes") ?? "").trim() || null,
  };

  let rxId = id;
  if (id) {
    const { error } = await admin.from("mr_prescriptions").update(row).eq("id", id);
    if (error) return { error: "Lưu đơn thất bại." };
  } else {
    const { data, error } = await admin
      .from("mr_prescriptions")
      .insert(row)
      .select("id")
      .single();
    if (error || !data) return { error: "Lưu đơn thất bại." };
    rxId = data.id as string;
  }
  finishTo(`/meds/rx/${rxId}`);
}
