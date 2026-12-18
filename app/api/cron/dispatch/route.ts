// Cron mỗi phút (docs/03): đánh dấu bỏ lỡ -> nhắc (lại) -> báo người theo dõi.
// Đã CLAIM (nguyên tử, qua RPC) rồi mới gửi: ưu tiên không nhắc trùng hơn là không bao giờ trượt.
// Mọi lỗi gửi được nuốt trong lib/notify; route này không được fail vì một tin gửi hỏng.
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { notifyRecipient, type NotifyRecipient } from "@/lib/notify";
import {
  reminderPush,
  reminderTelegram,
  followerPush,
  followerTelegram,
  adminCriticalPush,
  adminCriticalTelegram,
} from "@/lib/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface DueRow {
  r_event_id: string;
  r_person_id: string;
  r_scheduled_at: string;
  r_reminder_no: number;
  r_med_name: string;
  r_dose_text: string;
}

interface AlertRow {
  r_event_id: string;
  r_person_id: string;
  r_scheduled_at: string;
  r_med_name: string;
  r_is_critical: boolean;
}

interface AdminCriticalRow {
  r_event_id: string;
  r_person_id: string;
  r_scheduled_at: string;
  r_med_name: string;
}

const PROFILE_COLS = "id, notify_push, notify_telegram, telegram_chat_id";

function groupBy<T>(rows: T[], key: (r: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    const arr = m.get(k);
    if (arr) arr.push(r);
    else m.set(k, [r]);
  }
  return m;
}

/** Nhắc uống thuốc: gộp theo (người, giờ), gửi MỘT thông báo tới tài khoản chủ của người đó. */
async function dispatchReminders(
  admin: SupabaseClient,
  due: DueRow[],
  maxRepeats: number,
): Promise<number> {
  if (!due.length) return 0;
  const groups = groupBy(due, (r) => `${r.r_person_id}__${r.r_scheduled_at}`);

  const personIds = [...new Set(due.map((r) => r.r_person_id))];
  const { data: peopleData } = await admin
    .from("mr_people")
    .select("id, display_name, owner_profile_id")
    .in("id", personIds);
  const people = new Map(
    ((peopleData as { id: string; display_name: string; owner_profile_id: string | null }[]) ?? []).map(
      (p) => [p.id, p],
    ),
  );

  const ownerIds = [
    ...new Set(
      [...people.values()].map((p) => p.owner_profile_id).filter((x): x is string => !!x),
    ),
  ];
  const owners = new Map<string, NotifyRecipient>();
  const ownedCount = new Map<string, number>();
  if (ownerIds.length) {
    const { data: ownerData } = await admin.from("mr_profiles").select(PROFILE_COLS).in("id", ownerIds);
    for (const o of (ownerData as NotifyRecipient[]) ?? []) owners.set(o.id, o);
    // Đếm số người mà mỗi chủ đang quản (>=2 thì tiêu đề ghi rõ tên người).
    const { data: ownedData } = await admin
      .from("mr_people")
      .select("owner_profile_id")
      .in("owner_profile_id", ownerIds);
    for (const row of (ownedData as { owner_profile_id: string }[]) ?? []) {
      ownedCount.set(row.owner_profile_id, (ownedCount.get(row.owner_profile_id) ?? 0) + 1);
    }
  }

  // Người KHÔNG có tài khoản chủ (ông/bà/trẻ nhỏ không dùng điện thoại): nhắc gửi về MỌI admin
  // (quyết định v1: admin quản và xác nhận hộ). Chỉ truy vấn admin khi có người như vậy.
  const hasOwnerless = [...groups.values()].some(
    (rows) => !people.get(rows[0].r_person_id)?.owner_profile_id,
  );
  let admins: NotifyRecipient[] = [];
  if (hasOwnerless) {
    const { data: adminData } = await admin
      .from("mr_profiles")
      .select(PROFILE_COLS)
      .eq("role", "admin")
      .eq("active", true);
    admins = (adminData as NotifyRecipient[]) ?? [];
  }

  let sent = 0;
  for (const rows of groups.values()) {
    const first = rows[0];
    const person = people.get(first.r_person_id);
    if (!person) continue;

    const reminderNo = Math.max(...rows.map((r) => r.r_reminder_no));
    const meds = rows.map((r) => ({ name: r.r_med_name, dose_text: r.r_dose_text }));

    if (person.owner_profile_id) {
      const owner = owners.get(person.owner_profile_id);
      if (!owner) continue;
      const group = {
        personId: first.r_person_id,
        personName: person.display_name,
        ownerHasMultiplePeople: (ownedCount.get(owner.id) ?? 1) >= 2,
        scheduledAtISO: first.r_scheduled_at,
        reminderNo,
        maxRepeats,
        meds,
      };
      await notifyRecipient(admin, owner, {
        push: reminderPush(group),
        telegram: reminderTelegram(group),
      });
      sent += 1;
    } else {
      // Không có chủ -> gửi tới mọi admin, tiêu đề luôn ghi tên người.
      if (!admins.length) continue;
      const group = {
        personId: first.r_person_id,
        personName: person.display_name,
        ownerHasMultiplePeople: true,
        scheduledAtISO: first.r_scheduled_at,
        reminderNo,
        maxRepeats,
        meds,
      };
      const content = { push: reminderPush(group), telegram: reminderTelegram(group) };
      for (const a of admins) await notifyRecipient(admin, a, content);
      sent += 1;
    }
  }
  return sent;
}

/** Báo người theo dõi: gộp theo (người, giờ), gửi tới từng follower được gán. */
async function dispatchFollowerAlerts(admin: SupabaseClient, alerts: AlertRow[]): Promise<number> {
  if (!alerts.length) return 0;
  const groups = groupBy(alerts, (r) => `${r.r_person_id}__${r.r_scheduled_at}`);

  const personIds = [...new Set(alerts.map((r) => r.r_person_id))];
  const { data: peopleData } = await admin
    .from("mr_people")
    .select("id, display_name")
    .in("id", personIds);
  const people = new Map(
    ((peopleData as { id: string; display_name: string }[]) ?? []).map((p) => [p.id, p]),
  );

  const { data: accessData } = await admin
    .from("mr_person_access")
    .select("person_id, profile_id")
    .in("person_id", personIds);
  const access = groupBy((accessData as { person_id: string; profile_id: string }[]) ?? [], (a) => a.person_id);

  const followerIds = [
    ...new Set(((accessData as { profile_id: string }[]) ?? []).map((a) => a.profile_id)),
  ];
  if (!followerIds.length) return 0;

  const { data: followerData } = await admin.from("mr_profiles").select(PROFILE_COLS).in("id", followerIds);
  const followers = new Map(((followerData as NotifyRecipient[]) ?? []).map((f) => [f.id, f]));

  const now = Date.now();
  let sent = 0;
  for (const rows of groups.values()) {
    const first = rows[0];
    const person = people.get(first.r_person_id);
    if (!person) continue;
    const targets = (access.get(first.r_person_id) ?? [])
      .map((a) => followers.get(a.profile_id))
      .filter((x): x is NotifyRecipient => !!x);
    if (!targets.length) continue;

    const overdueMinutes = Math.max(
      0,
      Math.round((now - new Date(first.r_scheduled_at).getTime()) / 60000),
    );
    const group = {
      personName: person.display_name,
      scheduledAtISO: first.r_scheduled_at,
      overdueMinutes,
      meds: rows.map((r) => ({ name: r.r_med_name, is_critical: r.r_is_critical })),
    };
    const content = { push: followerPush(group), telegram: followerTelegram(group) };
    for (const target of targets) {
      await notifyRecipient(admin, target, content);
    }
    sent += 1;
  }
  return sent;
}

/** Báo admin (đã bật notify_critical_admin) khi có thuốc quan trọng quá giờ chưa xác nhận (M3). */
async function dispatchAdminCriticalAlerts(
  admin: SupabaseClient,
  rows: AdminCriticalRow[],
): Promise<number> {
  if (!rows.length) return 0;

  const { data: adminData } = await admin
    .from("mr_profiles")
    .select(PROFILE_COLS)
    .eq("role", "admin")
    .eq("active", true)
    .eq("notify_critical_admin", true);
  const admins = (adminData as NotifyRecipient[]) ?? [];
  if (!admins.length) return 0;

  const groups = groupBy(rows, (r) => `${r.r_person_id}__${r.r_scheduled_at}`);
  const personIds = [...new Set(rows.map((r) => r.r_person_id))];
  const { data: peopleData } = await admin
    .from("mr_people")
    .select("id, display_name")
    .in("id", personIds);
  const people = new Map(
    ((peopleData as { id: string; display_name: string }[]) ?? []).map((p) => [p.id, p]),
  );

  const now = Date.now();
  let sent = 0;
  for (const grpRows of groups.values()) {
    const first = grpRows[0];
    const person = people.get(first.r_person_id);
    if (!person) continue;

    const overdueMinutes = Math.max(
      0,
      Math.round((now - new Date(first.r_scheduled_at).getTime()) / 60000),
    );
    const group = {
      personName: person.display_name,
      scheduledAtISO: first.r_scheduled_at,
      overdueMinutes,
      medNames: grpRows.map((r) => r.r_med_name),
    };
    const content = {
      push: adminCriticalPush(group),
      telegram: adminCriticalTelegram(group),
    };
    for (const target of admins) {
      await notifyRecipient(admin, target, content);
    }
    sent += 1;
  }
  return sent;
}

async function handle(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "forbidden" }, { status: 401 });
  }
  const admin = createAdminClient();

  await admin.rpc("mr_mark_missed");

  const { data: s } = await admin.from("mr_settings").select("max_repeats").maybeSingle();
  const maxRepeats = (s as { max_repeats: number } | null)?.max_repeats ?? 2;

  const { data: dueData, error: dueErr } = await admin.rpc("mr_claim_due_reminders");
  if (dueErr) console.error("claim_due_error", dueErr.message);
  const reminders = await dispatchReminders(admin, (dueData as DueRow[]) ?? [], maxRepeats);

  const { data: alertData, error: alertErr } = await admin.rpc("mr_claim_follower_alerts");
  if (alertErr) console.error("claim_alerts_error", alertErr.message);
  const alerts = await dispatchFollowerAlerts(admin, (alertData as AlertRow[]) ?? []);

  const { data: adminCritData, error: adminCritErr } = await admin.rpc(
    "mr_claim_admin_critical_alerts",
  );
  if (adminCritErr) console.error("claim_admin_crit_error", adminCritErr.message);
  const adminAlerts = await dispatchAdminCriticalAlerts(
    admin,
    (adminCritData as AdminCriticalRow[]) ?? [],
  );

  return NextResponse.json({ ok: true, reminders, alerts, adminAlerts });
}

export { handle as GET, handle as POST };
