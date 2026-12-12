// Cron mỗi ngày 03:00 giờ VN (= 20:00 UTC): sinh liều cho 14 ngày tới (docs/03).
// Admin lưu/sửa thuốc cũng gọi mr_generate_events ngay (xem app/(app)/meds/actions.ts).
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAuthorizedCron } from "@/lib/cron-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handle(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "forbidden" }, { status: 401 });
  }
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("mr_generate_events", { p_days_ahead: 14 });
  if (error) {
    console.error("generate_error", error.message);
    return NextResponse.json({ ok: false, error: "generate_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, generated: data ?? 0 });
}

export { handle as GET, handle as POST };
