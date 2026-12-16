import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import {
  getViewablePeople,
  getPeopleOverview,
  getPersonCare,
  getCareCandidates,
} from "@/lib/data/people";
import {
  getMedsForPerson,
  getPrescriptionsForPerson,
  getStockOverview,
} from "@/lib/data/meds";
import { stockStatus } from "@/lib/stock";
import { formatNumber } from "@/lib/format";
import { timeToHHmm } from "@/lib/schedule";
import { vnToday } from "@/lib/time";
import type { Medication, PersonOverview } from "@/lib/types";
import Icon from "../Icon";
import DangerAction from "./DangerAction";
import CareSection from "./CareSection";
import AddPerson from "./AddPerson";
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
  const stock = stockStatus(med, vnToday().iso);
  return (
    <Link href={`/meds/${med.id}`} prefetch className={styles.medCard}>
      <div className={styles.medCardMain}>
        <div className={styles.mn}>
          <Icon name="pill" className={styles.icoAcc} />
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
          {stock.level !== "none" ? (
            <span
              className={
                stock.level === "low"
                  ? `${styles.medStock} ${styles.medStockLow}`
                  : styles.medStock
              }
            >
              <Icon name="box" />
              còn {formatNumber(med.stock_qty as number)} {med.unit}
            </span>
          ) : null}
        </div>
      </div>
      <span className={styles.chev} aria-hidden>›</span>
    </Link>
  );
}

function careText(p: PersonOverview): string {
  const parts: string[] = [`${formatNumber(p.med_count)} thuốc`];
  if (p.owner) {
    parts.push(
      p.owner.display_name === p.display_name
        ? "tự đăng nhập"
        : `${p.owner.display_name} xác nhận`,
    );
  } else {
    parts.push("chưa có tài khoản");
  }
  if (p.follower_count > 0) parts.push(`${formatNumber(p.follower_count)} theo dõi`);
  return parts.join(" · ");
}

/** Màn hub: danh sách người uống thuốc. */
async function HubView({ supabase }: { supabase: Awaited<ReturnType<typeof createClient>> }) {
  const [people, stockMeds] = await Promise.all([
    getPeopleOverview(supabase),
    getStockOverview(supabase),
  ]);
  const today = vnToday().iso;
  const lowCount = stockMeds.filter((m) => stockStatus(m, today).level === "low").length;
  return (
    <>
      {stockMeds.length > 0 ? (
        <Link href="/meds/stock" prefetch className={styles.navRow}>
          <Icon name="track" className={styles.navRowIco} />
          <span className={styles.navRowMid}>
            <span className={styles.navRowT}>Theo dõi thuốc</span>
            <span className={styles.navRowS}>
              Xem số còn lại của mọi thuốc
              {lowCount > 0 ? ` · ${formatNumber(lowCount)} sắp hết` : ""}
            </span>
          </span>
          <span className={styles.chev} aria-hidden>›</span>
        </Link>
      ) : null}
      {people.length === 0 ? (
        <p className={styles.note}>
          Chưa có người uống thuốc. Bấm “+ Thêm người uống thuốc” để bắt đầu.
        </p>
      ) : (
        people.map((p) => (
          <Link key={p.id} href={`/meds?p=${p.id}`} prefetch className={styles.medCard}>
            <div className={styles.medCardMain}>
              <div className={styles.mn}>
              <Icon name="person" className={styles.icoAcc} />
              {p.display_name}
            </div>
              <div className={styles.md}>{careText(p)}</div>
            </div>
            <span className={styles.chev} aria-hidden>›</span>
          </Link>
        ))
      )}
      <AddPerson />
      <p className={styles.footNote}>
        Mỗi người uống thuốc có trang riêng: thêm thuốc, giờ nhắc và chọn ai lo thuốc cho họ.
      </p>
    </>
  );
}

/** Màn chi tiết một người: thuốc + ai lo thuốc. */
async function PersonView({
  supabase,
  personId,
  personName,
}: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  personId: string;
  personName: string;
}) {
  const [meds, prescriptions, care, candidates] = await Promise.all([
    getMedsForPerson(supabase, personId),
    getPrescriptionsForPerson(supabase, personId),
    getPersonCare(supabase, personId),
    getCareCandidates(supabase),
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

  return (
    <>
      <Link href="/meds" prefetch className={styles.backBtn}>
        <span className={styles.c} aria-hidden>‹</span> Người uống thuốc
      </Link>
      <h2 className={styles.sectionTitle}>
        <Icon name="person" className={styles.icoAcc} />
        {personName}
      </h2>

      <div className={styles.listHead}>
        <Link href={`/meds/rx/new?p=${personId}`} prefetch className={styles.sec}>
          <Icon name="rx" />
          Tạo đơn
        </Link>
        <Link href={`/meds/new?p=${personId}`} prefetch className={styles.go}>
          <Icon name="pill" />
          Thêm thuốc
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
                <Icon name="rx" className={styles.icoAcc} />
                {rx.title}
                {group.length ? ` · ${groupDurationText(group)}` : " · chưa có thuốc"}
              </span>
              <span className={styles.chev} aria-hidden>›</span>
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

      <CareSection
        personId={personId}
        personName={personName}
        care={care}
        candidates={candidates}
      />

      <div className={styles.adminWrap}>
        <div className={styles.careGrp}>
          <div className={styles.sectionTitle}>
            <Icon name="trash" className={styles.icoBad} />
            Xóa người uống thuốc
          </div>
          <p className={styles.careNote}>
            Xóa “{personName}” sẽ xóa luôn toàn bộ thuốc và lịch sử uống của người này. Không khôi
            phục được. Thường chỉ dùng để dọn dữ liệu thử.
          </p>
          <div className={styles.careBody}>
            <DangerAction
              action={deletePerson}
              fields={{ id: personId }}
              trigger={`Xóa người “${personName}”`}
              message={`Xóa hẳn “${personName}” cùng mọi thuốc và lịch sử uống? Không thể hoàn tác. Gõ đúng tên bên dưới để xác nhận.`}
              confirmLabel="Xóa hẳn người này"
              requireType={personName}
            />
          </div>
        </div>
      </div>
    </>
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

  const { p } = await searchParams;
  if (!p) return <HubView supabase={supabase} />;

  const people = await getViewablePeople();
  const person = people.find((x) => x.id === p);
  if (!person) redirect("/meds");

  return (
    <PersonView supabase={supabase} personId={person.id} personName={person.display_name} />
  );
}
