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
import { buildMedEditHref, buildRxHref } from "@/lib/nav";
import { formatNumber } from "@/lib/format";
import { timeToHHmm } from "@/lib/schedule";
import { vnToday } from "@/lib/time";
import type { Medication, PersonOverview } from "@/lib/types";
import Icon from "../Icon";
import { Avatar, Badge, Button, InsetGroup, InsetRow } from "../ui";
import DangerAction from "./DangerAction";
import CareSection from "./CareSection";
import AddPerson from "./AddPerson";
import { deletePerson } from "./actions";
import s from "./meds.module.css";

export const dynamic = "force-dynamic";

const INSTR_LABEL: Record<string, string> = {
  before_meal: "Trước ăn",
  after_meal: "Sau ăn",
  with_meal: "Cùng bữa",
  empty_stomach: "Lúc đói",
};

function groupDurationText(meds: Medication[]): string {
  if (meds.some((m) => m.end_date === null && !m.until_empty)) return "Dùng lâu dài";
  if (meds.some((m) => m.end_date === null && m.until_empty)) return "Đến khi hết";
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

function MedInsetRow({ med }: { med: Medication }) {
  const times = (med.schedules ?? [])
    .filter((sc) => sc.active)
    .map((sc) => timeToHHmm(sc.time_of_day))
    .sort();
  const stock = stockStatus(med, vnToday().iso);
  const isLow = stock.level === "low";
  const metaParts = [
    med.dose_text,
    med.appearance,
    med.instructions ? INSTR_LABEL[med.instructions] : null,
  ].filter(Boolean);

  const guardParts: string[] = [];
  if (med.as_needed) {
    if (med.max_per_day != null)
      guardParts.push(`tối đa ${formatNumber(med.max_per_day)} lần/ngày`);
    if (med.min_interval_minutes != null)
      guardParts.push(`cách ${formatNumber(med.min_interval_minutes)} phút`);
  }

  return (
    <InsetRow
      href={buildMedEditHref(med.id, { p: med.person_id })}
      prefetch
      icon={<Icon name="pill" />}
      iconTone={isLow ? "warn" : "acc"}
      title={
        <>
          <span>{med.name}</span>
          {med.as_needed ? <Badge tone="mute">Khi cần</Badge> : null}
          {med.is_critical ? <Badge tone="crit">Quan trọng</Badge> : null}
        </>
      }
      subtitle={metaParts.join(" · ")}
      extra={
        <div className={s.medTimeLine}>
          <span>
            {med.as_needed
              ? guardParts.length
                ? guardParts.join(" · ")
                : "Dùng khi cần"
              : times.length
                ? times.join(" · ")
                : "Chưa có giờ nhắc"}
          </span>
          {stock.level !== "none" ? (
            <span className={isLow ? `${s.stockTag} ${s.stockTagLow}` : s.stockTag}>
              · còn {formatNumber(med.stock_qty as number)} {med.unit}
              {isLow ? " (Sắp hết)" : stock.level === "empty" ? " (Đã hết)" : ""}
            </span>
          ) : null}
        </div>
      }
      chevron
    />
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

/** Màn hub: danh sách người uống thuốc (Grouped Inset List chuẩn native). */
async function HubView({
  supabase,
}: {
  supabase: Awaited<ReturnType<typeof createClient>>;
}) {
  const [people, stockMeds] = await Promise.all([
    getPeopleOverview(supabase),
    getStockOverview(supabase),
  ]);
  const today = vnToday().iso;
  const lowCount = stockMeds.filter((m) => stockStatus(m, today).level === "low").length;

  return (
    <div className={s.stack}>
      {stockMeds.length > 0 ? (
        <Link href="/meds/stock" prefetch className={s.highlightRow}>
          <span className={s.hiIco}>
            <Icon name="track" />
          </span>
          <span className={s.hiMid}>
            <span className={s.hiTitle}>Theo dõi thuốc</span>
            <span className={s.hiSub}>
              Xem số còn lại của mọi thuốc
              {lowCount > 0 ? ` · ${formatNumber(lowCount)} sắp hết` : ""}
            </span>
          </span>
          <svg
            className={s.hiChev}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
        </Link>
      ) : null}

      <div className={s.secTitle}>Danh sách gia đình</div>

      {people.length === 0 ? (
        <p className={s.emptyNote}>
          Chưa có người uống thuốc. Bấm “Thêm người uống thuốc” để bắt đầu.
        </p>
      ) : (
        <InsetGroup>
          {people.map((p) => (
            <InsetRow
              key={p.id}
              href={`/meds?p=${p.id}`}
              prefetch
              leading={<Avatar name={p.display_name} muted={p.med_count === 0} />}
              title={p.display_name}
              subtitle={careText(p)}
              chevron
            />
          ))}
        </InsetGroup>
      )}

      <AddPerson />

      <p className={s.footNote}>
        Mỗi người uống thuốc có trang riêng: thêm thuốc, giờ nhắc và chọn ai lo thuốc cho họ.
      </p>
    </div>
  );
}

/** Màn chi tiết một người: thuốc theo đơn + ai lo thuốc + xóa người. */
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
    <div className={s.stack}>
      <div className={s.personHero}>
        <Avatar name={personName} />
        <div className={s.personHeroMeta}>
          <h2 className={s.personHeroName}>{personName}</h2>
          <div className={s.personHeroSub}>
            {formatNumber(meds.length)} thuốc đang dùng
            {prescriptions.length > 0
              ? ` · ${formatNumber(prescriptions.length)} đơn`
              : ""}
          </div>
        </div>
      </div>

      <div className={s.actionPair}>
        <Button
          variant="secondary"
          href={`/meds/rx/new?p=${personId}`}
          prefetch
          icon={<Icon name="rx" />}
        >
          Tạo đơn
        </Button>
        <Button
          variant="primary"
          href={`/meds/new?p=${personId}`}
          prefetch
          icon={<Icon name="plus" />}
        >
          Thêm thuốc
        </Button>
      </div>

      {meds.length === 0 && prescriptions.length === 0 ? (
        <p className={s.emptyNote}>
          Chưa có thuốc. Bấm “Thêm thuốc” để tạo lịch nhắc đầu tiên.
        </p>
      ) : null}

      {prescriptions.map((rx) => {
        const group = byRx.get(rx.id) ?? [];
        return (
          <section key={rx.id} className={s.stack} style={{ gap: "8px" }}>
            <Link href={buildRxHref(rx.id, personId)} prefetch className={s.secLink}>
              <span className={s.secLinkLeft}>
                <Icon name="rx" />
                {rx.title}
              </span>
              <span className={s.secLinkMeta}>
                {group.length ? groupDurationText(group) : "Chưa có thuốc"} ›
              </span>
            </Link>
            {group.length ? (
              <InsetGroup>
                {group.map((m) => (
                  <MedInsetRow key={m.id} med={m} />
                ))}
              </InsetGroup>
            ) : (
              <p className={s.emptyNote}>
                Đơn chưa có thuốc. Bấm vào tiêu đề đơn để thêm thuốc.
              </p>
            )}
          </section>
        );
      })}

      {loose.length ? (
        <section className={s.stack} style={{ gap: "8px" }}>
          <div className={s.secTitle}>Không thuộc đơn</div>
          <InsetGroup>
            {loose.map((m) => (
              <MedInsetRow key={m.id} med={m} />
            ))}
          </InsetGroup>
        </section>
      ) : null}

      <CareSection
        personId={personId}
        personName={personName}
        care={care}
        candidates={candidates}
      />

      <div className={s.dangerCard}>
        <div className={s.dangerTitle}>
          <Icon name="trash" />
          <span>Xóa người uống thuốc</span>
        </div>
        <p className={s.dangerDesc}>
          Xóa “{personName}” sẽ xóa luôn toàn bộ thuốc và lịch sử uống của người này.
          Không khôi phục được. Thường chỉ dùng để dọn dữ liệu thử.
        </p>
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
    <PersonView
      supabase={supabase}
      personId={person.id}
      personName={person.display_name}
    />
  );
}
