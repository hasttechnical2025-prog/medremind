import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getViewablePeople } from "@/lib/data/people";
import { getHistory } from "@/lib/data/doses";
import { formatDate, formatLongDate, formatTime } from "@/lib/format";
import { adherenceBadge, type BadgeKind } from "@/lib/doseStatus";
import type { DoseEvent } from "@/lib/types";
import HistoryAdminRow from "./HistoryAdminRow";
import Icon from "../Icon";
import styles from "../ui.module.css";

export const dynamic = "force-dynamic";

// Trạng thái tuân thủ hiển thị bằng chấm icon (gọn, không đẩy tên thuốc xuống dòng).
const STAT: Record<BadgeKind, { icon: string; dot: string }> = {
  ok: { icon: "check", dot: styles.statOk },
  late: { icon: "clock", dot: styles.statLate },
  due: { icon: "clock", dot: styles.statDue },
  bad: { icon: "xCircle", dot: styles.statLate },
  mute: { icon: "clock", dot: "" },
};
// Chữ chi tiết đi kèm (giữ số phút trễ/sớm, "Bỏ lỡ"); đúng giờ thì không cần.
const NOTE_CLASS: Partial<Record<BadgeKind, string>> = {
  late: styles.hnoteBad,
  due: styles.hnoteDue,
  bad: styles.hnoteBad,
};

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await getMyProfile();
  if (!profile) return null;

  const isAdmin = profile.role === "admin";
  const people = await getViewablePeople();
  if (!people.length) {
    return <p className={styles.note}>Chưa có lần uống nào.</p>;
  }
  const person = people.find((p) => p.id === sp.p) ?? people[0];
  const rows = await getHistory(supabase, person.id);

  if (!rows.length) {
    return <p className={styles.note}>Chưa có lần uống nào.</p>;
  }

  // Nhóm theo ngày (giờ VN), giữ thứ tự mới nhất trước.
  const groups: { key: string; header: string; rows: DoseEvent[] }[] = [];
  for (const r of rows) {
    const key = formatDate(r.scheduled_at);
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = { key, header: formatLongDate(r.scheduled_at), rows: [] };
      groups.push(g);
    }
    g.rows.push(r);
  }

  return (
    <>
      {groups.map((g) => (
        <section key={g.key} style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          <div className={styles.mn} style={{ padding: "0.25rem 0.125rem" }}>
            {g.header}
          </div>
          {g.rows.map((r) => {
            const badge = adherenceBadge(r.status, r.scheduled_at, r.taken_at);
            const when = r.taken_at ? formatTime(r.taken_at) : "—";
            const stat = STAT[badge.kind];
            const noteCls = NOTE_CLASS[badge.kind];
            return (
              <div className={styles.hrow} key={r.id}>
                <div className={styles.hname}>{r.medication.name}</div>
                <div className={styles.hmeta}>
                  <span
                    className={`${styles.statDot} ${stat.dot}`}
                    title={badge.label}
                  >
                    <Icon name={stat.icon} className={styles.icoPlain} />
                  </span>
                  <span className={styles.htime}>{when}</span>
                  <span className={styles.hdot} aria-hidden>
                    •
                  </span>
                  <span className={styles.hsched}>
                    Lịch {formatTime(r.scheduled_at)}
                  </span>
                  {noteCls ? (
                    <span className={`${styles.hnote} ${noteCls}`}>
                      {badge.label}
                    </span>
                  ) : null}
                  {isAdmin ? (
                    <HistoryAdminRow
                      eventId={r.id}
                      status={r.status}
                      takenAt={r.taken_at}
                    />
                  ) : null}
                </div>
              </div>
            );
          })}
        </section>
      ))}
    </>
  );
}
