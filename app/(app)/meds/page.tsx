import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import styles from "../ui.module.css";

export const dynamic = "force-dynamic";

// Quản lý thuốc/đơn thuốc là Pha 2. Pha 1: admin nhập dữ liệu thuốc bằng SQL.
export default async function MedsPage() {
  const supabase = await createClient();
  const profile = await getMyProfile(supabase);
  if (!profile) return null;
  if (profile.role !== "admin") redirect("/");

  return (
    <>
      <div className={styles.hrow}>
        <div className={styles.hrowB}>
          <div className={styles.mn}>Quản lý thuốc</div>
          <div className={styles.md}>
            Màn thêm/sửa thuốc và đơn thuốc sẽ có ở Pha 2. Hiện thời quản trị
            viên nhập dữ liệu thuốc bằng SQL trên Supabase.
          </div>
        </div>
      </div>
      <p className={styles.note}>Chỉ quản trị viên được thêm, sửa, xóa thuốc.</p>
    </>
  );
}
