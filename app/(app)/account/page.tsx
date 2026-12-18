import { getMyProfile, getMyNotifyPrefs } from "@/lib/data/profile";
import LargeTextToggle from "./LargeTextToggle";
import Notifications from "./Notifications";
import AdminCriticalToggle from "./AdminCriticalToggle";
import LogoutButton from "../LogoutButton";
import ClinicalNote from "../ClinicalNote";
import Icon from "../Icon";
import { Avatar, Badge, InsetGroup, InsetRow } from "../ui";
import s from "./account.module.css";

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
    <div className={s.stack}>
      <InsetGroup>
        <InsetRow
          leading={<Avatar name={profile.display_name} />}
          title={profile.display_name}
          subtitle={`Đăng nhập: ${profile.username}`}
          trailing={<Badge tone="ok">{ROLE_LABEL[profile.role]}</Badge>}
        />
        <InsetRow
          icon={<Icon name="lock" />}
          iconTone="mute"
          title="Giữ đăng nhập trên máy này"
          subtitle="Chỉ bấm Đăng xuất khi bạn đổi sang điện thoại khác."
        />
      </InsetGroup>

      <div className={s.secTitle}>Hiển thị</div>
      <LargeTextToggle initial={profile.large_text} />

      {notifyPrefs ? (
        <>
          <div className={s.secTitle}>Thông báo</div>
          <Notifications initial={notifyPrefs} />
        </>
      ) : null}

      {isAdmin ? (
        <>
          <div className={s.secTitle}>Quản trị gia đình</div>
          <InsetGroup>
            {notifyPrefs ? (
              <AdminCriticalToggle initial={notifyPrefs.notify_critical_admin} />
            ) : null}
            <InsetRow
              href="/account/admin"
              prefetch
              icon={<Icon name="shield" />}
              title="Cài đặt & tài khoản gia đình"
              subtitle="Thông số nhắc, tạo và quản lý tài khoản"
              chevron
            />
          </InsetGroup>
        </>
      ) : null}

      <div style={{ marginTop: "4px" }}>
        <LogoutButton />
      </div>

      <ClinicalNote />
    </div>
  );
}
