import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { REMEMBER_COOKIE, rememberFromValue, applyRemember } from "./remember";

type CookieToSet = { name: string; value: string; options: CookieOptions };

/**
 * Client Supabase cho phía server (Server Components, Route Handlers).
 * Đọc/ghi cookie phiên để giữ đăng nhập (xem docs/03, mục Auth).
 *
 * rememberOverride: ép lựa chọn "Giữ đăng nhập" cho lần ghi cookie này (dùng khi
 * đăng nhập, lúc cookie mr-remember chưa đọc lại được trong cùng request). Bỏ trống
 * thì đọc từ cookie mr-remember (mặc định: giữ).
 */
export async function createClient(rememberOverride?: boolean) {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          const remember =
            rememberOverride ??
            rememberFromValue(cookieStore.get(REMEMBER_COOKIE)?.value);
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, applyRemember(options, remember));
            }
          } catch {
            // Được gọi từ Server Component: middleware sẽ lo việc làm mới cookie.
          }
        },
      },
    },
  );
}
