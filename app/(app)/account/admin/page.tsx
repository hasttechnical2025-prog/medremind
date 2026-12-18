import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { listAccounts, listAllPeople } from "@/lib/data/accounts";
import { getSettings, getSchemaStatus } from "@/lib/data/settings";
import { appVersion } from "@/lib/version";
import Icon from "../../Icon";
import AdminAccounts from "../AdminAccounts";
import ReminderSettings from "../ReminderSettings";
import LogoutButton from "../../LogoutButton";
import s from "../account.module.css";

export const dynamic = "force-dynamic";

// Trang con Quản trị gia đình (chỉ admin): tách khỏi tab Tài khoản cá nhân.
export default async function AdminPage() {
  const profile = await getMyProfile();
  if (!profile) return null;
  if (profile.role !== "admin") redirect("/account");

  const supabase = await createClient();
  const [accounts, people, settings, schema, version] = await Promise.all([
    listAccounts(supabase),
    listAllPeople(supabase),
    getSettings(supabase),
    getSchemaStatus(supabase),
    appVersion(),
  ]);

  return (
    <div className={s.stack}>
      {schema?.behind ? (
        <div className={s.warnBanner} role="alert">
          <Icon name="alertTri" />
          <span>
            Cơ sở dữ liệu đang ở phiên bản{" "}
            <strong>{schema.applied ?? "chưa có"}</strong>, cũ hơn app (cần{" "}
            <strong>{schema.expected}</strong>). Hãy chạy các migration mới trên
            Supabase trước khi dùng tính năng mới.
          </span>
        </div>
      ) : null}

      {settings ? (
        <>
          <div className={s.secTitle}>Cài đặt nhắc</div>
          <ReminderSettings settings={settings} />
        </>
      ) : null}

      {accounts && people ? (
        <>
          <div className={s.secTitle}>Tài khoản gia đình</div>
          <AdminAccounts
            accounts={accounts}
            people={people}
            callerId={profile.id}
          />
        </>
      ) : null}

      <div style={{ marginTop: "4px" }}>
        <LogoutButton />
      </div>

      <p className={s.verNote}>Phiên bản app: {version}</p>
    </div>
  );
}
