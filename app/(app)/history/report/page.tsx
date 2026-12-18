import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getViewablePeople } from "@/lib/data/people";
import { getReportDoses } from "@/lib/data/doses";
import {
  parseReportRange,
  reportWindow,
  type ReportDoseInput,
} from "@/lib/report";
import ReportView, { type ReportPersonData } from "./ReportView";
import styles from "../../ui.module.css";

export const dynamic = "force-dynamic";

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; range?: string }>;
}) {
  const supabase = await createClient();
  const profile = await getMyProfile();
  if (!profile) return null;

  const people = await getViewablePeople();
  if (!people.length) {
    return <p className={styles.note}>Chưa có dữ liệu người uống thuốc.</p>;
  }

  const sp = await searchParams;
  const initialRange = parseReportRange(sp.range);
  const initialPersonId =
    sp.p && people.some((x) => x.id === sp.p) ? sp.p : people[0].id;

  // Tải sẵn 30 ngày cho mọi người thuộc quyền xem -> đổi người và đổi Tuần/Tháng tức thì 0ms.
  const now = new Date();
  const win30 = reportWindow("month", now);
  const rows: ReportPersonData[] = await Promise.all(
    people.map(async (p) => {
      const doses: ReportDoseInput[] = await getReportDoses(
        supabase,
        p.id,
        win30.startUTC,
        win30.endUTC,
      );
      return { id: p.id, name: p.display_name, doses };
    }),
  );

  return (
    <ReportView
      people={rows}
      initialPersonId={initialPersonId}
      initialRange={initialRange}
      nowISO={now.toISOString()}
    />
  );
}
