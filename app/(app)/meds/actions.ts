"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth";
import { parseViNumber } from "@/lib/parse";
import { buildRxHref, safeReturnTo } from "@/lib/nav";
import { endDateFor, hhmmToTime } from "@/lib/schedule";
import { generateTempPassword } from "@/lib/password";
import { normalizeUsername, usernameToEmail } from "@/lib/username";
import type { Instructions, Role } from "@/lib/types";

export type FormState = { error: string | null };

/** Kết quả tạo tài khoản ngay trong trang người uống thuốc: lỗi, hoặc thông tin đăng nhập hiện MỘT LẦN. */
export type CareState = {
  error: string | null;
  cred?: { username: string; password: string } | null;
};

const INSTR: Instructions[] = ["before_meal", "after_meal", "with_meal", "empty_stomach"];

type ParsedDuration =
  | { ok: true; endDate: string | null; untilEmpty: boolean }
  | { ok: false; error: string };

function resolveDuration(
  fd: FormData,
  startDate: string,
  asNeeded: boolean,
): ParsedDuration {
  // Thuốc dùng khi cần không có lịch kết thúc cố định và không kích hoạt nhắc mua theo ngày.
  if (asNeeded) return { ok: true, endDate: null, untilEmpty: false };

  const kind = String(fd.get("dur_kind") ?? "long");
  if (kind === "until_empty") {
    return { ok: true, endDate: null, untilEmpty: true };
  }
  if (kind === "days") {
    const raw = String(fd.get("dur_n") ?? "").trim();
    const n = parseViNumber(raw);
    if (!raw || n == null || !Number.isInteger(n) || n < 1) {
      return { ok: false, error: "Nhập số ngày dùng hợp lệ (từ 1 ngày trở lên)." };
    }
    return {
      ok: true,
      endDate: endDateFor(startDate, { kind: "days", n }),
      untilEmpty: false,
    };
  }
  if (kind === "until") {
    const endDate = String(fd.get("dur_end") ?? "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      return { ok: false, error: "Chọn ngày kết thúc hợp lệ." };
    }
    if (endDate < startDate) {
      return { ok: false, error: "Ngày kết thúc phải từ ngày bắt đầu trở đi." };
    }
    return { ok: true, endDate, untilEmpty: false };
  }
  return { ok: true, endDate: null, untilEmpty: false };
}

async function regenerate(admin: Awaited<ReturnType<typeof assertAdmin>>["admin"]) {
  await admin.rpc("mr_generate_events", { p_days_ahead: 14 });
}

/**
 * Đối chiếu lịch nhắc THEO GIỜ thay vì xóa sạch rồi tạo lại.
 * - Giờ không đổi: giữ nguyên lịch (giữ schedule_id) + cập nhật ngày + bật lại.
 * - Giờ mới: chèn thêm.
 * - Giờ đã bỏ: TẮT (active=false), không xóa — giữ liên kết lịch sử; liều tương lai chưa
 *   nhắc của giờ này sẽ bị dọn khi sinh lại (vì lịch đã tắt).
 * Nhờ giữ schedule_id của giờ không đổi, liều ĐÃ UỐNG không bị mồ côi và KHÔNG sinh liều
 * trùng cho cùng mốc giờ. desiredTimes: mảng "HH:mm:ss". Trả null nếu OK, hoặc câu lỗi.
 */
async function reconcileSchedules(
  admin: Awaited<ReturnType<typeof assertAdmin>>["admin"],
  medId: string,
  desiredTimes: string[],
  days: number[],
): Promise<string | null> {
  const { data: existing, error: exErr } = await admin
    .from("mr_schedules")
    .select("id, time_of_day")
    .eq("medication_id", medId);
  if (exErr) return "Lưu lịch nhắc thất bại.";

  const byTime = new Map(
    ((existing as { id: string; time_of_day: string }[]) ?? []).map((s) => [
      s.time_of_day,
      s.id,
    ]),
  );
  const desired = new Set(desiredTimes);

  const toInsert: {
    medication_id: string;
    time_of_day: string;
    days_of_week: number[];
    active: boolean;
  }[] = [];
  for (const t of desired) {
    const sid = byTime.get(t);
    if (sid) {
      const { error } = await admin
        .from("mr_schedules")
        .update({ days_of_week: days, active: true })
        .eq("id", sid);
      if (error) return "Lưu lịch nhắc thất bại.";
    } else {
      toInsert.push({ medication_id: medId, time_of_day: t, days_of_week: days, active: true });
    }
  }

  const removeIds = [...byTime.entries()]
    .filter(([t]) => !desired.has(t))
    .map(([, sid]) => sid);
  if (removeIds.length) {
    const { error } = await admin
      .from("mr_schedules")
      .update({ active: false })
      .in("id", removeIds);
    if (error) return "Lưu lịch nhắc thất bại.";
  }
  if (toInsert.length) {
    const { error } = await admin.from("mr_schedules").insert(toInsert);
    if (error) return "Lưu lịch nhắc thất bại.";
  }
  return null;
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

  const asNeeded = fd.get("as_needed") === "1";
  const times = asNeeded
    ? []
    : [...new Set(fd.getAll("times").map((t) => String(t)).filter(Boolean))].sort();
  if (!asNeeded && times.length === 0) return { error: "Thêm ít nhất một giờ nhắc." };

  const maxPerDayRaw = String(fd.get("max_per_day") ?? "").trim();
  const maxPerDayParsed = maxPerDayRaw ? parseViNumber(maxPerDayRaw) : null;
  if (maxPerDayRaw && (maxPerDayParsed == null || !Number.isInteger(maxPerDayParsed) || maxPerDayParsed < 1)) {
    return { error: "Số lần tối đa mỗi ngày phải là số nguyên từ 1 trở lên." };
  }
  const minIntervalRaw = String(fd.get("min_interval_minutes") ?? "").trim();
  const minIntervalParsed = minIntervalRaw ? parseViNumber(minIntervalRaw) : null;
  if (minIntervalRaw && (minIntervalParsed == null || !Number.isInteger(minIntervalParsed) || minIntervalParsed < 1)) {
    return { error: "Khoảng cách tối thiểu (phút) phải là số nguyên từ 1 trở lên." };
  }

  const daysRaw = fd.getAll("days").map((d) => Number(d)).filter((n) => n >= 1 && n <= 7);
  const days = daysRaw.length ? [...new Set(daysRaw)].sort((a, b) => a - b) : [1, 2, 3, 4, 5, 6, 7];

  const startDate = String(fd.get("start_date") ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { error: "Ngày bắt đầu không hợp lệ." };
  const durRes = resolveDuration(fd, startDate, asNeeded);
  if (!durRes.ok) return { error: durRes.error };
  const { endDate, untilEmpty } = durRes;

  const instrRaw = String(fd.get("instructions") ?? "");
  const instructions = INSTR.includes(instrRaw as Instructions) ? (instrRaw as Instructions) : null;
  const doseQty = parseViNumber(String(fd.get("dose_qty") ?? "")) ?? 1;
  const stockRaw = String(fd.get("stock_qty") ?? "").trim();
  const stockQty = stockRaw ? parseViNumber(stockRaw) : null;
  const unit = String(fd.get("unit") ?? "").trim() || "viên";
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
    as_needed: asNeeded,
    max_per_day: asNeeded ? maxPerDayParsed : null,
    min_interval_minutes: minIntervalParsed,
    notes: String(fd.get("notes") ?? "").trim() || null,
    stock_qty: stockQty,
    unit,
    start_date: startDate,
    end_date: endDate,
    until_empty: untilEmpty,
    active: true,
  };

  let medId = id;
  if (id) {
    const { error } = await admin.from("mr_medications").update(row).eq("id", id);
    if (error) return { error: "Lưu thuốc thất bại." };
  } else {
    const { data, error } = await admin
      .from("mr_medications")
      .insert(row)
      .select("id")
      .single();
    if (error || !data) return { error: "Lưu thuốc thất bại." };
    medId = data.id as string;
  }

  // Đối chiếu lịch theo giờ (không xóa sạch) để không làm mồ côi liều đã uống,
  // không sinh liều trùng cho cùng mốc giờ khi sửa thuốc.
  const sErr = await reconcileSchedules(
    admin,
    medId as string,
    times.map((t) => hhmmToTime(t)),
    days,
  );
  if (sErr) return { error: sErr };

  await regenerate(admin);
  const returnTo = safeReturnTo(fd.get("return_to"));
  // Ưu tiên quay về đúng trang nguồn đã mở form (Theo dõi thuốc / Chi tiết đơn / Hồ sơ).
  finishTo(returnTo ?? (rxId ? buildRxHref(rxId, personId) : `/meds?p=${personId}`));
}

/** Ngừng thuốc (active=false), giữ lịch sử. Sinh lại để bỏ liều tương lai chưa nhắc. */
export async function stopMed(fd: FormData): Promise<void> {
  const { admin } = await assertAdmin();
  const id = String(fd.get("id") ?? "").trim();
  const personId = String(fd.get("person_id") ?? "").trim();
  const returnTo = safeReturnTo(fd.get("return_to"));
  if (id) {
    await admin.from("mr_medications").update({ active: false }).eq("id", id);
    await regenerate(admin);
  }
  finishTo(returnTo ?? `/meds?p=${personId}`);
}

/** Xóa HẲN thuốc — chỉ khi chưa có liều ĐÃ UỐNG. Nếu đã có lịch sử uống, chuyển sang Ngừng
 *  (an toàn lâm sàng: không bao giờ xóa lịch sử uống). UI chỉ hiện nút này khi an toàn. */
export async function deleteMed(fd: FormData): Promise<void> {
  const { admin } = await assertAdmin();
  const id = String(fd.get("id") ?? "").trim();
  const personId = String(fd.get("person_id") ?? "").trim();
  const returnTo = safeReturnTo(fd.get("return_to"));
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
  finishTo(returnTo ?? (personId ? `/meds?p=${personId}` : "/meds"));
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

/** Thêm người uống thuốc mới (chỉ tên). Chủ/người theo dõi gán sau ở trang chi tiết. */
export async function addPerson(_prev: FormState, fd: FormData): Promise<FormState> {
  const { admin } = await assertAdmin();
  const name = String(fd.get("name") ?? "").trim();
  if (!name) return { error: "Nhập tên người uống thuốc." };
  const { data, error } = await admin
    .from("mr_people")
    .insert({ display_name: name })
    .select("id")
    .single();
  if (error || !data) return { error: "Thêm người thất bại." };
  finishTo(`/meds?p=${data.id}`);
}

/**
 * Tạo tài khoản đăng nhập NGAY trong trang người uống thuốc và gắn luôn:
 * relation="owner"  -> vai trò user, đặt làm chủ xác nhận của người này (tự đăng nhập);
 * relation="follower" -> vai trò follower, cấp quyền xem người này.
 * Trả mật khẩu tạm MỘT LẦN để admin đưa cho họ. Không chuyển trang (còn phải hiện mật khẩu).
 */
export async function addCareAccount(_prev: CareState, fd: FormData): Promise<CareState> {
  const { admin } = await assertAdmin();
  const personId = String(fd.get("person_id") ?? "").trim();
  const relation = String(fd.get("relation") ?? "");
  const displayName = String(fd.get("display_name") ?? "").trim();
  const username = normalizeUsername(String(fd.get("username") ?? ""));

  if (!personId) return { error: "Thiếu người uống thuốc." };
  if (relation !== "owner" && relation !== "follower") return { error: "Quan hệ không hợp lệ." };
  if (!displayName) return { error: "Nhập tên hiển thị." };
  if (!username) return { error: "Nhập tên đăng nhập." };

  const { data: existing } = await admin
    .from("mr_profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (existing) return { error: "Tên đăng nhập đã tồn tại." };

  // Cấp làm chủ: người này phải chưa có chủ (tránh ghi đè nhầm).
  if (relation === "owner") {
    const { data: person } = await admin
      .from("mr_people")
      .select("owner_profile_id")
      .eq("id", personId)
      .maybeSingle();
    if ((person as { owner_profile_id: string | null } | null)?.owner_profile_id) {
      return { error: "Người này đã có tài khoản xác nhận. Gỡ trước khi cấp mới." };
    }
  }

  const role: Role = relation === "owner" ? "user" : "follower";
  const password = generateTempPassword();
  const { data: created, error: cErr } = await admin.auth.admin.createUser({
    email: usernameToEmail(username),
    password,
    email_confirm: true,
  });
  if (cErr || !created?.user) return { error: "Không tạo được tài khoản." };
  const uid = created.user.id;

  try {
    const { error: pErr } = await admin
      .from("mr_profiles")
      .insert({ id: uid, username, display_name: displayName, role, active: true });
    if (pErr) throw pErr;
    if (relation === "owner") {
      const { error } = await admin
        .from("mr_people")
        .update({ owner_profile_id: uid })
        .eq("id", personId);
      if (error) throw error;
    } else {
      const { error } = await admin
        .from("mr_person_access")
        .insert({ person_id: personId, profile_id: uid });
      if (error) throw error;
    }
  } catch {
    await admin.auth.admin.deleteUser(uid); // hoàn tác, không để lại tài khoản hỏng
    return { error: "Tạo tài khoản thất bại, đã hoàn tác." };
  }

  revalidatePath("/", "layout");
  return { error: null, cred: { username, password } };
}

/** Gỡ tài khoản xác nhận khỏi người này (owner_profile_id = NULL). Tài khoản KHÔNG bị xóa. */
export async function unlinkOwner(fd: FormData): Promise<void> {
  const { admin } = await assertAdmin();
  const personId = String(fd.get("person_id") ?? "").trim();
  if (personId) {
    await admin.from("mr_people").update({ owner_profile_id: null }).eq("id", personId);
  }
  finishTo(`/meds?p=${personId}`);
}

/** Đặt một tài khoản CÓ SẴN làm chủ xác nhận của người này. */
export async function setOwnerExisting(fd: FormData): Promise<void> {
  const { admin } = await assertAdmin();
  const personId = String(fd.get("person_id") ?? "").trim();
  const profileId = String(fd.get("profile_id") ?? "").trim();
  if (personId && profileId) {
    await admin.from("mr_people").update({ owner_profile_id: profileId }).eq("id", personId);
  }
  finishTo(`/meds?p=${personId}`);
}

/** Cho một tài khoản CÓ SẴN theo dõi người này (thêm quyền xem, bỏ qua nếu đã có). */
export async function addFollowerExisting(fd: FormData): Promise<void> {
  const { admin } = await assertAdmin();
  const personId = String(fd.get("person_id") ?? "").trim();
  const profileId = String(fd.get("profile_id") ?? "").trim();
  if (personId && profileId) {
    const { data: existing } = await admin
      .from("mr_person_access")
      .select("person_id")
      .eq("person_id", personId)
      .eq("profile_id", profileId)
      .maybeSingle();
    if (!existing) {
      await admin.from("mr_person_access").insert({ person_id: personId, profile_id: profileId });
    }
  }
  finishTo(`/meds?p=${personId}`);
}

/** Bỏ một người theo dõi khỏi người này (xóa quyền xem). Tài khoản KHÔNG bị xóa. */
export async function removeFollower(fd: FormData): Promise<void> {
  const { admin } = await assertAdmin();
  const personId = String(fd.get("person_id") ?? "").trim();
  const profileId = String(fd.get("profile_id") ?? "").trim();
  if (personId && profileId) {
    await admin
      .from("mr_person_access")
      .delete()
      .eq("person_id", personId)
      .eq("profile_id", profileId);
  }
  finishTo(`/meds?p=${personId}`);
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
  finishTo(buildRxHref(rxId as string, personId));
}
