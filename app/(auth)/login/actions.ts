"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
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
  if (!username || !password) {
    return { error: "Nhập tên đăng nhập và mật khẩu." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(username),
    password,
  });
  if (error) {
    return { error: "Sai tên đăng nhập hoặc mật khẩu." };
  }

  // Tài khoản bị khóa (active=false): đẩy ra ngay và báo rõ.
  const { data } = await supabase
    .from("mr_profiles")
    .select("active")
    .maybeSingle();
  if (!data) {
    await supabase.auth.signOut();
    return { error: "Tài khoản chưa được thiết lập. Liên hệ quản trị viên." };
  }
  if (data.active === false) {
    await supabase.auth.signOut();
    return { error: "Tài khoản đã bị khóa. Liên hệ quản trị viên." };
  }

  redirect("/");
}
