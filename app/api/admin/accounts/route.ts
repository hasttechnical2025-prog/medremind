import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { generateTempPassword } from "@/lib/password";
import { normalizeUsername, usernameToEmail } from "@/lib/username";
import type { Role } from "@/lib/types";

const ROLES: Role[] = ["admin", "user", "follower"];

// POST: tạo tài khoản mới (admin). Trả mật khẩu tạm MỘT LẦN.
export async function POST(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.res;
  const { admin } = guard.ctx;

  let body: {
    display_name?: string;
    username?: string;
    role?: string;
    new_person_name?: string;
    person_ids?: string[];
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const display_name = (body.display_name ?? "").trim();
  const username = normalizeUsername(body.username ?? "");
  const role = body.role as Role;
  const personIds = Array.isArray(body.person_ids) ? body.person_ids : [];
  const newPersonName = (body.new_person_name ?? "").trim();

  if (!display_name) return NextResponse.json({ error: "Thiếu tên hiển thị." }, { status: 400 });
  if (!username) return NextResponse.json({ error: "Thiếu tên đăng nhập." }, { status: 400 });
  if (!ROLES.includes(role)) return NextResponse.json({ error: "Vai trò không hợp lệ." }, { status: 400 });

  // Tên đăng nhập đã tồn tại?
  const { data: existing } = await admin
    .from("mr_profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (existing) return NextResponse.json({ error: "Tên đăng nhập đã tồn tại." }, { status: 409 });

  const password = generateTempPassword();
  const { data: created, error: cErr } = await admin.auth.admin.createUser({
    email: usernameToEmail(username),
    password,
    email_confirm: true,
  });
  if (cErr || !created?.user) {
    return NextResponse.json({ error: "Không tạo được tài khoản." }, { status: 500 });
  }
  const userId = created.user.id;

  try {
    const { error: pErr } = await admin
      .from("mr_profiles")
      .insert({ id: userId, username, display_name, role, active: true });
    if (pErr) throw pErr;

    if (role === "user") {
      // Để trống tên người uống thuốc VÀ không gán ai -> tự tạo hồ sơ theo tên hiển thị
      // (phương án A: ca phổ biến người này tự uống thuốc). Admin vẫn đổi/thêm sau được.
      const personName = newPersonName || (personIds.length === 0 ? display_name : "");
      if (personName) {
        const { error } = await admin
          .from("mr_people")
          .insert({ display_name: personName, owner_profile_id: userId });
        if (error) throw error;
      }
      if (personIds.length) {
        const { error } = await admin
          .from("mr_people")
          .update({ owner_profile_id: userId })
          .in("id", personIds);
        if (error) throw error;
      }
    } else if (role === "follower" && personIds.length) {
      const { error } = await admin
        .from("mr_person_access")
        .insert(personIds.map((pid) => ({ person_id: pid, profile_id: userId })));
      if (error) throw error;
    }
  } catch {
    // Rollback thủ công: xóa user vừa tạo để không để lại tài khoản hỏng.
    await admin.auth.admin.deleteUser(userId);
    return NextResponse.json(
      { error: "Tạo tài khoản thất bại, đã hoàn tác." },
      { status: 500 },
    );
  }

  return NextResponse.json({ username, password }, { status: 201 });
}
