// Cron mỗi ngày 03:00 giờ VN (= 20:00 UTC): sinh liều cho 14 ngày tới (docs/03) + nhắc mua
// thuốc sắp hết (M1). Admin lưu/sửa thuốc cũng gọi mr_generate_events ngay (xem meds/actions.ts).
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { notifyRecipient, type NotifyRecipient } from "@/lib/notify";
import { lowStockPush, lowStockTelegram, type LowStockItem } from "@/lib/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface LowStockRow {
  r_med_id: string;
  r_person_id: string;
  r_person_name: string;
  r_med_name: string;
  r_unit: string;
  r_stock_qty: number;
  r_days_left: number;
}

/** Nhắc mua: thuốc vừa chạm "sắp hết" -> gửi MỖI admin một thông báo (một lần, chống trùng
 *  bằng cờ low_stock_notified_at trong RPC). Chỉ truy vấn admin khi có thuốc cần nhắc. */
async function dispatchLowStock(admin: SupabaseClient, rows: LowStockRow[]): Promise<number> {
  if (!rows.length) return 0;
  const { data: adminData } = await admin
    .from("mr_profiles")
    .select("id, notify_push, notify_telegram, telegram_chat_id")
    .eq("role", "admin")
    .eq("active", true);
  const admins = (adminData as NotifyRecipient[] | null) ?? [];
  if (!admins.length) return 0;

  let sent = 0;
  for (const r of rows) {
    const item: LowStockItem = {
      medId: r.r_med_id,
      medName: r.r_med_name,
      personName: r.r_person_name,
      stockQty: Number(r.r_stock_qty),
      unit: r.r_unit,
      daysLeft: r.r_days_left,
    };
    const content = { push: lowStockPush(item), telegram: lowStockTelegram(item) };
    for (const a of admins) await notifyRecipient(admin, a, content);
    sent += 1;
  }
  return sent;
}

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

  // Nhắc mua thuốc sắp hết. Lỗi gửi được nuốt trong notify; không để route fail vì việc này.
  let lowStock = 0;
  const { data: lowData, error: lowErr } = await admin.rpc("mr_claim_low_stock");
  if (lowErr) console.error("claim_low_stock_error", lowErr.message);
  else lowStock = await dispatchLowStock(admin, (lowData as LowStockRow[]) ?? []);

  return NextResponse.json({ ok: true, generated: data ?? 0, lowStock });
}

export { handle as GET, handle as POST };
