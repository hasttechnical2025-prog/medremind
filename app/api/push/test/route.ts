// Gửi một thông báo thử tới MỌI thiết bị của chính người đang đăng nhập (nút "Gửi thử thông báo").
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToProfile } from "@/lib/push";
import { testPush } from "@/lib/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });

  try {
    const sent = await sendPushToProfile(createAdminClient(), user.id, testPush());
    return NextResponse.json({ ok: true, sent });
  } catch (err) {
    console.error("push_test_error", String(err));
    return NextResponse.json({ error: "send_failed" }, { status: 500 });
  }
}
