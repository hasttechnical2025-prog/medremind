// Tạo mã kết nối Telegram cho NGƯỜI ĐANG ĐĂNG NHẬP. Mã 8 ký tự, dùng một lần, hết hạn 15 phút.
// Người dùng không UPDATE mr_profiles trực tiếp được -> route này dùng service role sau khi xác minh JWT.
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateTempPassword } from "@/lib/password";
import { getBotUsername } from "@/lib/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });

  const code = generateTempPassword(8); // alphabet an toàn, bỏ ký tự dễ nhầm
  const admin = createAdminClient();
  const { error } = await admin
    .from("mr_profiles")
    .update({ telegram_link_code: code, telegram_link_code_at: new Date().toISOString() })
    .eq("id", user.id);
  if (error) {
    console.error("telegram_linkcode_error", error.message);
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }

  const bot = await getBotUsername();
  return NextResponse.json({ code, bot });
}
