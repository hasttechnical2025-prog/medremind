import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { REMEMBER_COOKIE, rememberFromValue, applyRemember } from "@/lib/supabase/remember";

type CookieToSet = { name: string; value: string; options: CookieOptions };

// Làm mới phiên (refresh token) ở mỗi request và điều hướng:
// chưa đăng nhập -> /login; đã đăng nhập mà vào /login -> /. Giữ đăng nhập là bắt buộc (CLAUDE.md 7).
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          const remember = rememberFromValue(
            request.cookies.get(REMEMBER_COOKIE)?.value,
          );
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, applyRemember(options, remember));
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isLogin = path === "/login";

  if (!user && !isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  if (user && isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  // Bỏ qua tài nguyên tĩnh, icon, manifest, service worker, VÀ mọi route /api.
  // Các route /api tự xác thực (admin JWT / CRON_SECRET / secret webhook Telegram);
  // nếu để middleware chạy, cron và webhook (không có phiên đăng nhập) sẽ bị đẩy về /login.
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icons/|manifest.webmanifest|sw.js).*)",
  ],
};
