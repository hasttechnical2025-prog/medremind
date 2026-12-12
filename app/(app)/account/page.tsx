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
      <div className={styles.hrow}>
        <div className={styles.hrowB}>
          <div className={styles.mn}>
            <Icon name="person" className={styles.icoAcc} />
            {profile.display_name}
          </div>
          <div className={styles.md}>
            Tên đăng nhập: {profile.username} · {ROLE_LABEL[profile.role]}
          </div>
        </div>
      </div>

      <div className={styles.hrow}>
        <div className={styles.hrowB}>
          <div className={styles.mn}>
            <Icon name="lock" className={styles.icoAcc} />
            Đăng nhập được giữ trên máy này
          </div>
          <div className={styles.md}>
            Bạn không cần nhập lại mỗi lần mở app. Chỉ bấm Đăng xuất khi đổi máy.
          </div>
        </div>
      </div>

      <div className={styles.secLabel}>Của tôi</div>

      <LargeTextToggle initial={profile.large_text} />

      {notifyPrefs ? <Notifications initial={notifyPrefs} /> : null}

      {isAdmin && schema?.behind ? (
        <div className={styles.ro}>
          Cơ sở dữ liệu đang ở phiên bản {schema.applied ?? "chưa có"}, cũ hơn app (cần{" "}
          {schema.expected}). Hãy chạy các migration mới trên Supabase trước khi dùng tính năng mới.
        </div>
      ) : null}

      {isAdmin && settings ? (
        <>
          <div className={styles.secLabel}>Quản trị gia đình</div>
          <div className={styles.adminWrap}>
            <div className={styles.sectionTitle}>
              <Icon name="bell" className={styles.icoAcc} />
              Cài đặt nhắc
            </div>
            <ReminderSettings settings={settings} />
          </div>
        </>
      ) : null}

      {isAdmin && accounts && people ? (
        <AdminAccounts accounts={accounts} people={people} callerId={profile.id} />
      ) : null}

      {isAdmin ? (
        <p className={styles.note}>Phiên bản app: {version}</p>
      ) : null}

      <div>
        <LogoutButton />
      </div>

      <p className={styles.note}>
        App chỉ nhắc và ghi lại. App không thay lời dặn của bác sĩ hoặc dược sĩ.
      </p>
      <p className={styles.note}>
        Không có đăng ký công khai. Mọi tài khoản do quản trị viên cấp.
      </p>
    </>
  );
}
