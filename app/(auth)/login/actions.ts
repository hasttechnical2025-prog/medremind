"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { REMEMBER_COOKIE } from "@/lib/supabase/remember";
import { normalizeUsername, usernameToEmail } from "@/lib/username";

export type LoginState = { error: string | null };

// Đăng nhập ở phía server: ghép email định danh nội bộ (USERNAME_EMAIL_DOMAIN chỉ ở server),
// ký phiên vào cookie bền. Thông báo lỗi chung, không nói rõ sai tên hay sai mật khẩu (docs/03).
export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const username = normalizeUsername(String(formData.get("username") ?? ""));
  const password = String(formData.get("password") ?? "");
  // Ô "Giữ đăng nhập trên máy này": có mặt trong form = đã tick.
  const keep = formData.get("keep") != null;
  if (!username || !password) {
    return { error: "Nhập tên đăng nhập và mật khẩu." };
  }

  // Truyền lựa chọn giữ đăng nhập để cookie phiên được ký đúng ngay từ lần này
  // (không giữ -> cookie theo phiên trình duyệt).
  const supabase = await createClient(keep);
  const { data: signIn, error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(username),
    password,
  });
  if (error || !signIn.user) {
    return { error: "Sai tên đăng nhập hoặc mật khẩu." };
  }

  // Tài khoản bị khóa (active=false): đẩy ra ngay và báo rõ.
  // Lọc theo id người đăng nhập: admin có RLS xem MỌI hồ sơ nên không lọc sẽ trả nhiều dòng
  // -> maybeSingle lỗi -> báo nhầm "chưa thiết lập".
  const { data } = await supabase
    .from("mr_profiles")
    .select("active")
    .eq("id", signIn.user.id)
    .maybeSingle();
  if (!data) {
    await supabase.auth.signOut();
    return { error: "Tài khoản chưa được thiết lập. Liên hệ quản trị viên." };
  }
  if (data.active === false) {
    await supabase.auth.signOut();
    return { error: "Tài khoản đã bị khóa. Liên hệ quản trị viên." };
  }

  // Ghi nhớ lựa chọn cho các lần sau (middleware/server đọc cookie này khi làm mới phiên).
  // Giữ: cookie bền ~400 ngày. Không giữ: cookie theo phiên trình duyệt (không maxAge).
  const cookieStore = await cookies();
  if (keep) {
    cookieStore.set(REMEMBER_COOKIE, "1", {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 400,
    });
  } else {
    cookieStore.set(REMEMBER_COOKIE, "0", { path: "/", sameSite: "lax" });
  }

  redirect("/");
}
