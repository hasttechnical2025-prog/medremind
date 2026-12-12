import { createClient } from "@/lib/supabase/server";
import { getMyProfile, getMyNotifyPrefs } from "@/lib/data/profile";
import { listAccounts, listAllPeople } from "@/lib/data/accounts";
import { getSettings, getSchemaStatus } from "@/lib/data/settings";
import { appVersion } from "@/lib/version";
import LargeTextToggle from "./LargeTextToggle";
import Notifications from "./Notifications";
import AdminAccounts from "./AdminAccounts";
import ReminderSettings from "./ReminderSettings";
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
  const supabase = await createClient();
  const profile = await getMyProfile();
  if (!profile) return null;

  const isAdmin = profile.role === "admin";
  const notifyPrefs = await getMyNotifyPrefs();
  const [accounts, people, settings, schema, version] = isAdmin
    ? await Promise.all([
        listAccounts(supabase),
        listAllPeople(supabase),
        getSettings(supabase),
        getSchemaStatus(supabase),
        appVersion(),
      ])
    : [null, null, null, null, null];

  return (
    <>
      <div className={styles.cardGroup} style={{ marginBottom: "0.5rem" }}>
        <div className={styles.setRow}>
          <Icon name="person" className={styles.rowIco} />
          <span className={styles.setLead}>
            <span className={styles.setT}>{profile.display_name}</span>
            <span className={styles.setS}>Đăng nhập: {profile.username}</span>
          </span>
          <span className={styles.accRl}>{ROLE_LABEL[profile.role]}</span>
        </div>
        <div className={styles.setRow}>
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

      {isAdmin && schema?.behind ? (
        <div className={styles.ro} style={{ marginTop: "0.75rem" }}>
          Cơ sở dữ liệu đang ở phiên bản {schema.applied ?? "chưa có"}, cũ hơn app (cần{" "}
          {schema.expected}). Hãy chạy các migration mới trên Supabase trước khi dùng tính năng mới.
        </div>
      ) : null}

      {isAdmin && settings ? (
        <>
          <div className={`${styles.zone} ${styles.zoneAdmin}`}>
            Quản trị gia đình <span className={styles.zoneHint}>· chỉ admin</span>
          </div>
          <div className={styles.grpTitle}>Cài đặt nhắc</div>
          <ReminderSettings settings={settings} />
        </>
      ) : null}

      {isAdmin && accounts && people ? (
        <>
          <div className={styles.grpTitle}>Tài khoản gia đình</div>
          <AdminAccounts accounts={accounts} people={people} callerId={profile.id} />
        </>
      ) : null}

      {isAdmin ? (
        <p className={styles.footNote} style={{ marginTop: "1rem" }}>
          Phiên bản app: {version}
        </p>
      ) : null}

      <div style={{ marginTop: "1rem" }}>
        <LogoutButton />
      </div>

      <p className={styles.footNote} style={{ marginTop: "0.875rem" }}>
        App chỉ nhắc và ghi lại. App không thay lời dặn của bác sĩ hoặc dược sĩ.
      </p>
    </>
  );
}
