// Webhook Telegram. Chỉ xử lý "/start <mã>" để kết nối chat với một tài khoản (docs/03).
// Xác thực header X-Telegram-Bot-Api-Secret-Token (so sánh hằng định); sai -> 401.
// Mọi trường hợp hợp lệ trả 200 nhanh (Telegram kỳ vọng 200).
import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendTelegramMessage } from "@/lib/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LINK_CODE_TTL_MS = 15 * 60 * 1000;

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

interface TgUpdate {
  message?: {
    chat?: { id?: number };
    text?: string;
  };
}

export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET ?? "";
  const got = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!secret || !safeEqual(got, secret)) {
    return NextResponse.json({ error: "forbidden" }, { status: 401 });
  }

  let update: TgUpdate;
  try {
    update = (await req.json()) as TgUpdate;
  } catch {
    return NextResponse.json({ ok: true }); // bỏ qua payload rác
  }

  const text = update.message?.text?.trim() ?? "";
  const chatId = update.message?.chat?.id;
  if (chatId == null || !text.startsWith("/start")) {
    return NextResponse.json({ ok: true }); // chỉ xử lý /start
  }

  // "/start <mã>" hoặc "/start@bot <mã>"
  const code = text.split(/\s+/)[1]?.trim() ?? "";
  const admin = createAdminClient();

  if (code) {
    const { data: prof } = await admin
      .from("mr_profiles")
      .select("id, telegram_link_code_at")
      .eq("telegram_link_code", code)
      .maybeSingle();
    const at = (prof as { telegram_link_code_at: string | null } | null)?.telegram_link_code_at;
    const fresh = at != null && Date.now() - new Date(at).getTime() <= LINK_CODE_TTL_MS;
    if (prof && fresh) {
      await admin
        .from("mr_profiles")
        .update({
          telegram_chat_id: chatId,
          telegram_link_code: null,
          telegram_link_code_at: null,
        })
        .eq("id", (prof as { id: string }).id);
      await sendTelegramMessage(
        chatId,
        "Đã kết nối. Bạn sẽ nhận nhắc uống thuốc tại đây.",
      ).catch(() => {});
      return NextResponse.json({ ok: true });
    }
  }

  await sendTelegramMessage(chatId, "Mã không đúng hoặc đã hết hạn.").catch(() => {});
  return NextResponse.json({ ok: true });
}
