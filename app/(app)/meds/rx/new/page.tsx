import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getViewablePeople } from "@/lib/data/people";
import { formatDate } from "@/lib/format";
import { vnToday } from "@/lib/time";
import RxForm from "../../RxForm";
import styles from "../../../ui.module.css";

export const dynamic = "force-dynamic";

export default async function NewRxPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string }>;
}) {
  const supabase = await createClient();
  const profile = await getMyProfile(supabase);
  if (!profile) return null;
  if (profile.role !== "admin") redirect("/");

  const { p } = await searchParams;
  const people = await getViewablePeople(supabase);
  const personId = p && people.some((x) => x.id === p) ? p : people[0]?.id;
  if (!personId) return <p className={styles.note}>Chưa có người dùng thuốc.</p>;

  const today = vnToday().iso;
  return (
    <RxForm
      personId={personId}
      rx={null}
      defaultTitle={`Đơn ngày ${formatDate(today)}`}
      defaultIssued={today}
    />
  );
}
