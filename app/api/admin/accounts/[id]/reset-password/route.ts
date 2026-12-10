import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { generateTempPassword } from "@/lib/password";

// POST: cấp lại mật khẩu tạm cho một tài khoản. Trả mật khẩu MỘT LẦN.
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.res;
  const { admin } = guard.ctx;
  const { id } = await params;

  const password = generateTempPassword();
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) {
    return NextResponse.json({ error: "Cấp lại mật khẩu thất bại." }, { status: 500 });
  }
  return NextResponse.json({ password });
}
