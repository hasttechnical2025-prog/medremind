import Link from "next/link";
import { getMyProfile, getMyNotifyPrefs } from "@/lib/data/profile";
import LargeTextToggle from "./LargeTextToggle";
import Notifications from "./Notifications";
import LogoutButton from "../LogoutButton";
import Icon from "../Icon";
import styles from "../ui.module.css";

export const dynamic = "force-dynamic";

const ROLE_LABEL = {
  admin: "Quản trị",
  user: "Người dùng thuốc",
  follower: "Người theo dõi",
} as const;

export default async function AccountPage() {
  const profile = await getMyProfile();
  if (!profile) return null;

  const isAdmin = profile.role === "admin";
  const notifyPrefs = await getMyNotifyPrefs();

  return (
    <>
      <div className={styles.cardGroup} style={{ marginBottom: "0.5rem" }}>
        <div className={`${styles.setRow} ${styles.setRowTight}`}>
          <Icon name="person" className={styles.rowIco} />
          <span className={styles.setLead}>
            <span className={styles.setT}>{profile.display_name}</span>
            <span className={styles.setS}>Đăng nhập: {profile.username}</span>
          </span>
          <span className={styles.accRl}>{ROLE_LABEL[profile.role]}</span>
        </div>
        <div className={`${styles.setRow} ${styles.setRowTight}`}>
          <Icon name="lock" className={styles.rowIco} />
          <span className={styles.setLead}>
            <span className={styles.setS}>
              Đăng nhập được giữ trên máy này. Chỉ bấm Đăng xuất khi đổi máy.
            </span>
          </span>
        </div>
      </div>

      <div className={styles.zone}>Của tôi</div>

      <div className={styles.grpTitle}>Hiển thị</div>
      <LargeTextToggle initial={profile.large_text} />

      {notifyPrefs ? (
        <>
          <div className={styles.grpTitle}>Thông báo</div>
          <Notifications initial={notifyPrefs} />
        </>
      ) : null}

      {isAdmin ? (
        <>
          <div className={`${styles.zone} ${styles.zoneAdmin}`}>Quản trị gia đình</div>
          <div className={styles.cardGroup}>
            <Link href="/account/admin" className={styles.rowBtn} style={{ borderTop: 0 }}>
              <div className={styles.setRow}>
                <Icon name="shield" className={styles.rowIco} />
                <span className={styles.setLead}>
                  <span className={styles.setT}>Cài đặt &amp; tài khoản gia đình</span>
                  <span className={styles.setS}>Cài đặt nhắc, tạo và quản lý tài khoản</span>
                </span>
                <span className={styles.chev}>›</span>
              </div>
            </Link>
          </div>
        </>
      ) : null}

      <div style={{ marginTop: "1rem" }}>
        <LogoutButton />
      </div>

      <p className={styles.clinNote} style={{ marginTop: "0.875rem" }}>
        App chỉ nhắc và ghi lại. App không thay lời dặn của bác sĩ hoặc dược sĩ.
      </p>
    </>
  );
}
