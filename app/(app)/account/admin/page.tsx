import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { listAccounts, listAllPeople } from "@/lib/data/accounts";
import { getSettings, getSchemaStatus } from "@/lib/data/settings";
import { appVersion } from "@/lib/version";
import AdminAccounts from "../AdminAccounts";
import ReminderSettings from "../ReminderSettings";
import LogoutButton from "../../LogoutButton";
import styles from "../../ui.module.css";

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
    <>
      <Link href="/account" className={styles.backBtn}>
        <span className={styles.c}>‹</span> Tài khoản
      </Link>

      {schema?.behind ? (
        <div className={styles.ro}>
          Cơ sở dữ liệu đang ở phiên bản {schema.applied ?? "chưa có"}, cũ hơn app (cần{" "}
          {schema.expected}). Hãy chạy các migration mới trên Supabase trước khi dùng tính năng mới.
        </div>
      ) : null}

      {settings ? (
        <>
          <div className={styles.grpTitle}>Cài đặt nhắc</div>
          <ReminderSettings settings={settings} />
        </>
      ) : null}

      {accounts && people ? (
        <>
          <div className={styles.grpTitle}>Tài khoản gia đình</div>
          <AdminAccounts accounts={accounts} people={people} callerId={profile.id} />
        </>
      ) : null}

      <div style={{ marginTop: "1rem" }}>
        <LogoutButton />
      </div>

      <p className={styles.footNote} style={{ marginTop: "0.875rem" }}>
        Phiên bản app: {version}
      </p>
    </>
  );
}
