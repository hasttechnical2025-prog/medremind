import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import LargeTextToggle from "./LargeTextToggle";
import LogoutButton from "../LogoutButton";
import styles from "../ui.module.css";

export const dynamic = "force-dynamic";

const ROLE_LABEL = {
  admin: "Quản trị",
  user: "Người dùng thuốc",
  follower: "Người theo dõi",
} as const;

export default async function AccountPage() {
  const supabase = await createClient();
  const profile = await getMyProfile(supabase);
  if (!profile) return null;

  return (
    <>
      <div className={styles.hrow}>
        <div className={styles.hrowB}>
          <div className={styles.mn}>{profile.display_name}</div>
          <div className={styles.md}>
            Tên đăng nhập: {profile.username} · {ROLE_LABEL[profile.role]}
          </div>
        </div>
      </div>

      <div className={styles.hrow}>
        <div className={styles.hrowB}>
          <div className={styles.mn}>Đăng nhập được giữ trên máy này</div>
          <div className={styles.md}>
            Bạn không cần nhập lại mỗi lần mở app. Chỉ bấm Đăng xuất khi đổi máy.
          </div>
        </div>
      </div>

      <LargeTextToggle initial={profile.large_text} />

      {profile.role === "admin" ? (
        <div className={styles.hrow}>
          <div className={styles.hrowB}>
            <div className={styles.mn}>Quản lý tài khoản & nhắc</div>
            <div className={styles.md}>
              Tạo tài khoản, cấp lại mật khẩu, khóa/mở khóa và cài đặt nhắc sẽ có
              ở Pha 2.
            </div>
          </div>
        </div>
      ) : null}

      <div>
        <LogoutButton />
      </div>

      <p className={styles.note}>
        Không có đăng ký công khai. Mọi tài khoản do quản trị viên cấp.
      </p>
    </>
  );
}
