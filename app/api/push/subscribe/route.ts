// Lưu/hủy một thiết bị nhận thông báo đẩy của NGƯỜI ĐANG ĐĂNG NHẬP.
// Xác minh JWT (cookie phiên) rồi dùng service role để upsert theo endpoint
// (xử lý được cả khi một thiết bị từng gắn tài khoản khác).
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function currentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

// POST: đăng ký / cập nhật thiết bị.
export async function POST(req: Request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });

  let body: { endpoint?: string; keys?: { p256dh?: string; auth?: string }; userAgent?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const endpoint = body.endpoint?.trim();
  const p256dh = body.keys?.p256dh?.trim();
  const auth = body.keys?.auth?.trim();
  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json({ error: "invalid_subscription" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin.from("mr_push_subscriptions").upsert(
    {
      profile_id: uid,
      endpoint,
      p256dh,
      auth,
      user_agent: body.userAgent?.slice(0, 300) ?? null,
      active: true,
    },
    { onConflict: "endpoint" },
  );
  if (error) {
    console.error("push_subscribe_error", error.message);
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

// DELETE: hủy một thiết bị (đặt active=false), chỉ của chính mình.
export async function DELETE(req: Request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });

  let body: { endpoint?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const endpoint = body.endpoint?.trim();
  if (!endpoint) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const admin = createAdminClient();
  await admin
    .from("mr_push_subscriptions")
    .update({ active: false })
    .eq("endpoint", endpoint)
    .eq("profile_id", uid);
  return NextResponse.json({ ok: true });
}
