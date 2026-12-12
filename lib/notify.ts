// Gửi một nội dung qua các kênh mà người nhận đang bật (push và/hoặc Telegram).
// CHỈ chạy ở server. KHÔNG bao giờ ném: cron phải chạy tới cùng dù một kênh lỗi (docs/03).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PushPayload } from "@/lib/messages";
import { sendPushToProfile } from "@/lib/push";
import { sendTelegramMessage } from "@/lib/telegram";

export interface NotifyRecipient {
  id: string;
  notify_push: boolean;
  notify_telegram: boolean;
  telegram_chat_id: number | null;
}

export interface NotifyContent {
  push: PushPayload;
  telegram: string;
}

export interface NotifyResult {
  pushSent: number;
  telegramSent: boolean;
}

function appBaseUrl(): string {
  return (process.env.APP_BASE_URL || "").replace(/\/+$/, "") || "/";
}

/** Gửi tới một người nhận qua các kênh đang bật. Mọi lỗi được nuốt và ghi log. */
export async function notifyRecipient(
  admin: SupabaseClient,
  recipient: NotifyRecipient,
  content: NotifyContent,
): Promise<NotifyResult> {
  const result: NotifyResult = { pushSent: 0, telegramSent: false };

  if (recipient.notify_push) {
    try {
      result.pushSent = await sendPushToProfile(admin, recipient.id, content.push);
    } catch (err) {
      console.error("notify_push_error", { profileId: recipient.id, err: String(err) });
    }
  }

  if (recipient.notify_telegram && recipient.telegram_chat_id != null) {
    try {
      await sendTelegramMessage(recipient.telegram_chat_id, content.telegram, {
        buttonUrl: appBaseUrl(),
        buttonText: "Mở app",
      });
      result.telegramSent = true;
    } catch (err) {
      console.error("notify_telegram_error", { profileId: recipient.id, err: String(err) });
    }
  }

  return result;
}
