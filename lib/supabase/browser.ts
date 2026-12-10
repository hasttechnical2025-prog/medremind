"use client";

import { createBrowserClient } from "@supabase/ssr";

/** Client Supabase cho trình duyệt. Dùng JWT của người dùng; RLS chặn theo vai trò. */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
