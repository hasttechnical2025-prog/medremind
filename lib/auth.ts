// Xác minh quyền ở phía server. Vai trò admin được xác minh bằng JWT (cookie phiên),
// KHÔNG tin tham số client. Dùng cho route handlers (service role) và server actions.
// Xem CLAUDE.md quy tắc 2: thao tác admin chạy ở server sau khi xác minh JWT là admin.

import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export interface AdminContext {
  /** Client gắn JWT người gọi (dùng để đọc theo RLS nếu cần). */
  supabase: SupabaseClient;
  /** Client service role (BỎ QUA RLS) — chỉ dùng sau khi đã xác minh admin. */
  admin: SupabaseClient;
  callerId: string;
}

async function verifyAdmin(): Promise<
  { ok: true; ctx: AdminContext } | { ok: false; status: 401 | 403 }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, status: 401 };
  const { data: prof } = await supabase
    .from("mr_profiles")
    .select("role, active")
    .eq("id", user.id)
    .maybeSingle();
  if (!prof || prof.active === false || prof.role !== "admin") {
    return { ok: false, status: 403 };
  }
  return { ok: true, ctx: { supabase, admin: createAdminClient(), callerId: user.id } };
}

/** Dùng trong Route Handlers: trả context nếu là admin, ngược lại trả Response 401/403. */
export async function requireAdmin(): Promise<
  { ok: true; ctx: AdminContext } | { ok: false; res: NextResponse }
> {
  const r = await verifyAdmin();
  if (r.ok) return r;
  const msg = r.status === 401 ? "not_authenticated" : "forbidden";
  return { ok: false, res: NextResponse.json({ error: msg }, { status: r.status }) };
}

/** Dùng trong Server Actions: ném lỗi nếu không phải admin. */
export async function assertAdmin(): Promise<AdminContext> {
  const r = await verifyAdmin();
  if (!r.ok) throw new Error(r.status === 401 ? "not_authenticated" : "forbidden");
  return r.ctx;
}
