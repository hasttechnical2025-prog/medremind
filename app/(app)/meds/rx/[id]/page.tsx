import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getViewablePeople } from "@/lib/data/people";
import { getPrescription, getMedsForPerson } from "@/lib/data/meds";
import Icon from "../../../Icon";
import { formatDate } from "@/lib/format";
import { timeToHHmm } from "@/lib/schedule";
import { vnToday } from "@/lib/time";
import RxForm from "../../RxForm";
import DangerAction from "../../DangerAction";
import { deletePrescription } from "../../actions";
import styles from "../../../ui.module.css";

export const dynamic = "force-dynamic";

export default async function EditRxPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const profile = await getMyProfile();
  if (!profile) return null;
  if (profile.role !== "admin") redirect("/");

  const { id } = await params;
  const rx = await getPrescription(supabase, id);
  if (!rx) redirect("/meds");

  const [allMeds, people] = await Promise.all([
    getMedsForPerson(supabase, rx.person_id),
    getViewablePeople(),
  ]);
  const meds = allMeds.filter((m) => m.prescription_id === rx.id);
  const personName = people.find((x) => x.id === rx.person_id)?.display_name ?? "Người uống thuốc";
  const today = vnToday().iso;

  return (
    <>
      <Link href={`/meds?p=${rx.person_id}`} prefetch className={styles.backBtn}>
        <span className={styles.c} aria-hidden>‹</span> {personName}
      </Link>
      <h2 className={styles.sectionTitle}>
        <Icon name="rx" className={styles.icoAcc} />
        {rx.title}
      </h2>

      <div className={styles.group}>
        <div className={styles.groupHead}>
          <span>
            <Icon name="pill" className={styles.icoAcc} />
            Thuốc trong đơn
          </span>
        </div>
        {meds.length === 0 ? (
          <p className={styles.note}>Chưa có thuốc trong đơn này.</p>
        ) : (
          meds.map((m) => {
            const times = (m.schedules ?? [])
              .filter((s) => s.active)
              .map((s) => timeToHHmm(s.time_of_day))
              .sort();
            return (
              <Link key={m.id} href={`/meds/${m.id}`} prefetch className={styles.medCard}>
                <div className={styles.medCardMain}>
                  <div className={styles.mn}>{m.name}</div>
                  <div className={styles.md}>
                    {m.dose_text}
                    {m.end_date ? ` · đến ${formatDate(m.end_date)}` : " · dùng lâu dài"}
                  </div>
                  <div className={styles.medTimes}>
                    {times.length ? times.join(" · ") : "Chưa có giờ nhắc"}
                  </div>
                </div>
                <span className={styles.chev} aria-hidden>›</span>
              </Link>
            );
          })
        )}
        <Link
          href={`/meds/new?p=${rx.person_id}&rx=${rx.id}`}
          prefetch
          className={`${styles.go} ${styles.block}`}
        >
          <Icon name="pill" />
          Thêm thuốc vào đơn
        </Link>
      </div>

      <details className={styles.safety}>
        <summary>
          <span>
            <Icon name="rx" className={styles.icoAcc} />
            Chi tiết đơn (tiêu đề, ngày cấp, nơi cấp, ghi chú)
          </span>
        </summary>
        <RxForm
          personId={rx.person_id}
          rx={rx}
          defaultTitle={`Đơn ngày ${formatDate(today)}`}
          defaultIssued={today}
        />
      </details>

      <div className={styles.adminWrap}>
        <div className={styles.sectionTitle}>
          <Icon name="trash" className={styles.icoBad} />
          Xóa đơn thuốc
        </div>
        <p className={styles.hint}>
          Xóa đơn này. {meds.length > 0 ? "Thuốc trong đơn không bị mất" : "Đơn đang trống"} — chúng
          chuyển sang nhóm “Không thuộc đơn”.
        </p>
        <DangerAction
          action={deletePrescription}
          fields={{ id: rx.id, person_id: rx.person_id }}
          trigger="Xóa đơn thuốc"
          message={`Xóa đơn “${rx.title}”? Thuốc trong đơn sẽ được giữ lại và chuyển sang “Không thuộc đơn”.`}
          confirmLabel="Xóa đơn"
        />
      </div>
    </>
  );
}
