import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getViewablePeople } from "@/lib/data/people";
import { getMedsForPerson, getPrescriptionsForPerson } from "@/lib/data/meds";
import { formatDate, formatNumber } from "@/lib/format";
import { timeToHHmm } from "@/lib/schedule";
import { vnToday } from "@/lib/time";
import type { Medication } from "@/lib/types";
import PersonSelect from "./PersonSelect";
import DangerAction from "./DangerAction";
import { deletePerson } from "./actions";
import styles from "../ui.module.css";

export const dynamic = "force-dynamic";

const INSTR_LABEL: Record<string, string> = {
  before_meal: "Trước ăn",
  after_meal: "Sau ăn",
  with_meal: "Cùng bữa",
  empty_stomach: "Lúc đói",
};

function groupDurationText(meds: Medication[]): string {
  if (meds.some((m) => m.end_date === null)) return "Dùng lâu dài";
  const ends = meds.map((m) => m.end_date as string).sort();
  const maxEnd = ends[ends.length - 1];
  const today = vnToday().iso;
  const d =
    Math.round(
      (Date.parse(`${maxEnd}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000,
    ) + 1;
  if (d <= 0) return "Đã hết";
  return `còn ${formatNumber(d)} ngày`;
}

function MedCard({ med }: { med: Medication }) {
  const times = (med.schedules ?? [])
    .filter((s) => s.active)
    .map((s) => timeToHHmm(s.time_of_day))
    .sort();
  return (
    <Link href={`/meds/${med.id}`} prefetch className={styles.medCard}>
      <div className={styles.medCardMain}>
        <div className={styles.mn}>
          {med.name}
          {med.is_critical ? <span className={styles.critBadge}>Quan trọng</span> : null}
        </div>
        <div className={styles.md}>
          {med.dose_text}
          {med.appearance ? ` · ${med.appearance}` : ""}
          {med.instructions ? ` · ${INSTR_LABEL[med.instructions]}` : ""}
        </div>
        <div className={styles.medTimes}>
          {times.length ? times.join(" · ") : "Chưa có giờ nhắc"}
        </div>
      </div>
      <span className={styles.editLink}>Sửa</span>
    </Link>
  );
}

export default async function MedsPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string }>;
}) {
  const supabase = await createClient();
  const profile = await getMyProfile();
  if (!profile) return null;
  if (profile.role !== "admin") redirect("/");

  const people = await getViewablePeople();
  const { p } = await searchParams;
  const personId = p && people.some((x) => x.id === p) ? p : people[0]?.id;

  if (!personId) {
    return (
      <p className={styles.note}>Chưa có người dùng thuốc. Tạo tài khoản ở tab Tài khoản.</p>
    );
  }

  const [meds, prescriptions] = await Promise.all([
    getMedsForPerson(supabase, personId),
    getPrescriptionsForPerson(supabase, personId),
  ]);

  // Nhóm theo đơn, giữ thứ tự đơn (mới nhất trước), đơn rỗng vẫn hiện.
  const byRx = new Map<string | null, Medication[]>();
  for (const rx of prescriptions) byRx.set(rx.id, []);
  const loose: Medication[] = [];
  for (const m of meds) {
    if (m.prescription_id && byRx.has(m.prescription_id)) {
      byRx.get(m.prescription_id)!.push(m);
    } else {
      loose.push(m);
    }
  }
  const person = people.find((x) => x.id === personId);
  return (
    <>
      <PersonSelect people={people} selected={personId} />

      <div className={styles.listHead}>
        <Link href={`/meds/new?p=${personId}`} prefetch className={styles.go}>
          + Thêm thuốc
        </Link>
        <Link
          href={`/meds/rx/new?p=${personId}`}
          prefetch
          className={`${styles.sec} ${styles.block}`}
        >
          + Tạo đơn thuốc
        </Link>
      </div>

      {meds.length === 0 ? (
        <p className={styles.note}>Chưa có thuốc. Bấm “+ Thêm thuốc” để bắt đầu.</p>
      ) : null}

      {prescriptions.map((rx) => {
        const group = byRx.get(rx.id) ?? [];
        return (
          <section key={rx.id} className={styles.group}>
            <Link href={`/meds/rx/${rx.id}`} prefetch className={styles.groupHead}>
              <span>
                {rx.title}
                {group.length ? ` · ${groupDurationText(group)}` : " · chưa có thuốc"}
              </span>
              <span className={styles.editLink}>Sửa đơn</span>
            </Link>
            {group.map((m) => (
              <MedCard key={m.id} med={m} />
            ))}
          </section>
        );
      })}

      {loose.length ? (
        <section className={styles.group}>
          <div className={styles.groupHead}>
            <span>Không thuộc đơn</span>
          </div>
          {loose.map((m) => (
            <MedCard key={m.id} med={m} />
          ))}
        </section>
      ) : null}

      <p className={styles.note}>Chỉ quản trị viên được thêm, sửa, ngừng thuốc.</p>

      {person ? (
        <div className={styles.adminWrap}>
          <div className={styles.sectionTitle}>Xóa người uống thuốc</div>
          <p className={styles.hint}>
            Xóa “{person.display_name}” sẽ xóa luôn toàn bộ thuốc và lịch sử uống của người này.
            Không khôi phục được. Thường chỉ dùng để dọn dữ liệu thử.
          </p>
          <DangerAction
            action={deletePerson}
            fields={{ id: person.id }}
            trigger={`Xóa người “${person.display_name}”`}
            message={`Xóa hẳn “${person.display_name}” cùng mọi thuốc và lịch sử uống? Không thể hoàn tác. Gõ đúng tên bên dưới để xác nhận.`}
            confirmLabel="Xóa hẳn người này"
            requireType={person.display_name}
          />
        </div>
      ) : null}
    </>
  );
}
