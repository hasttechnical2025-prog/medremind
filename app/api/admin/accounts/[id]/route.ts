import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";

const BAN_FOREVER = "876000h"; // ~100 năm (docs/03)

// PATCH: khóa/mở khóa, đặt lại danh sách người được xem (follower),
// thêm người dùng thuốc vào tài khoản (user), gán chủ cho người có sẵn.
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.res;
  const { admin, callerId } = guard.ctx;
  const { id } = await params;

  let body: {
    action?: string;
    person_ids?: string[];
    name?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }
  const action = body.action;
  const personIds = Array.isArray(body.person_ids) ? body.person_ids : [];

  if (action === "lock" || action === "unlock") {
    if (action === "lock" && id === callerId) {
      return NextResponse.json(
        { error: "Không thể tự khóa tài khoản của mình." },
        { status: 400 },
      );
    }
    const active = action === "unlock";
    const { error: e1 } = await admin
      .from("mr_profiles")
      .update({ active })
      .eq("id", id);
    if (e1) return NextResponse.json({ error: "Cập nhật thất bại." }, { status: 500 });
    const { error: e2 } = await admin.auth.admin.updateUserById(id, {
      ban_duration: active ? "none" : BAN_FOREVER,
    });
    if (e2) return NextResponse.json({ error: "Cập nhật trạng thái đăng nhập thất bại." }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "set_viewers") {
    // Đặt lại toàn bộ quyền xem của một follower.
    const { error: dErr } = await admin
      .from("mr_person_access")
      .delete()
      .eq("profile_id", id);
    if (dErr) return NextResponse.json({ error: "Cập nhật quyền xem thất bại." }, { status: 500 });
    if (personIds.length) {
      const { error: iErr } = await admin
        .from("mr_person_access")
        .insert(personIds.map((pid) => ({ person_id: pid, profile_id: id })));
      if (iErr) return NextResponse.json({ error: "Cập nhật quyền xem thất bại." }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "add_person") {
    const name = (body.name ?? "").trim();
    if (!name) return NextResponse.json({ error: "Thiếu tên người dùng thuốc." }, { status: 400 });
    const { error } = await admin
      .from("mr_people")
      .insert({ display_name: name, owner_profile_id: id });
    if (error) return NextResponse.json({ error: "Thêm người thất bại." }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "attach_people") {
    const { error } = await admin
      .from("mr_people")
      .update({ owner_profile_id: id })
      .in("id", personIds);
    if (error) return NextResponse.json({ error: "Gán chủ thất bại." }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Hành động không hợp lệ." }, { status: 400 });
}

// DELETE: xóa hẳn một tài khoản đăng nhập. mr_profiles cascade theo auth.users;
// người do tài khoản này quản (owner_profile_id) trở thành "chưa có chủ" (SET NULL), không bị xóa.
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.res;
  const { admin, callerId } = guard.ctx;
  const { id } = await params;

  if (id === callerId) {
    return NextResponse.json(
      { error: "Không thể xóa tài khoản của chính mình." },
      { status: 400 },
    );
  }

  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) return NextResponse.json({ error: "Xóa tài khoản thất bại." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
