// Web Push (kênh chính), thư viện `web-push`. CHỈ chạy ở server.
// VAPID_PRIVATE_KEY không có tiền tố NEXT_PUBLIC_ nên không lọt vào bundle client.
import webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PushPayload } from "@/lib/messages";

let configured = false;

/** Cấu hình VAPID một lần cho tiến trình server. Ném lỗi khi thiếu khóa. */
function ensureConfigured() {
  if (configured) return;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@example.com";
  if (!publicKey || !privateKey) throw new Error("Thiếu khóa VAPID.");
  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;
}

interface PushSub {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

/**
 * Gửi một thông báo tới MỌI thiết bị active của một profile.
 * - 404/410 (thiết bị hết hạn): đặt active=false, không gửi lại.
 * - Lỗi khác: ghi log, KHÔNG ném (để cron không fail).
 * - Thành công: cập nhật last_ok_at.
 * Trả về số thiết bị gửi thành công.
 */
export async function sendPushToProfile(
  admin: SupabaseClient,
  profileId: string,
  payload: PushPayload,
): Promise<number> {
  ensureConfigured();
  const { data } = await admin
    .from("mr_push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("profile_id", profileId)
    .eq("active", true);
  const subs = (data as PushSub[] | null) ?? [];
  if (!subs.length) return 0;

  const json = JSON.stringify(payload);
  let ok = 0;
  const expired: string[] = [];
  const succeeded: string[] = [];

  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          json,
          { TTL: 3600, urgency: "high" },
        );
        ok += 1;
        succeeded.push(s.id);
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          expired.push(s.id);
        } else {
          console.error("push_send_failed", { profileId, status });
        }
      }
    }),
  );

  if (expired.length) {
    await admin.from("mr_push_subscriptions").update({ active: false }).in("id", expired);
  }
  if (succeeded.length) {
    await admin
      .from("mr_push_subscriptions")
      .update({ last_ok_at: new Date().toISOString() })
      .in("id", succeeded);
  }
  return ok;
}
