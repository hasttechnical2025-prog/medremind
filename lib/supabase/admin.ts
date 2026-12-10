import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Client service-role: CHỈ dùng trong Route Handlers phía server, sau khi đã xác minh
 * JWT là admin (xem docs/03). KHÔNG bao giờ import file này vào mã chạy ở client.
 * SUPABASE_SERVICE_ROLE_KEY không có tiền tố NEXT_PUBLIC_ nên không lọt vào bundle client.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error("Thiếu SUPABASE_SERVICE_ROLE_KEY hoặc NEXT_PUBLIC_SUPABASE_URL.");
  }
  return createSupabaseClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
