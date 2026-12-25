import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getPrescription, getMedsForPerson } from "@/lib/data/meds";
import Icon from "../../../Icon";
import { formatDate, formatNumber } from "@/lib/format";
import { buildMedEditHref } from "@/lib/nav";
import { timeToHHmm } from "@/lib/schedule";
import { vnToday } from "@/lib/time";
import { Button, InsetGroup, InsetRow } from "../../../ui";
import RxForm from "../../RxForm";
import DangerAction from "../../DangerAction";
import { deletePrescription } from "../../actions";
import s from "../../meds.module.css";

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

  const allMeds = await getMedsForPerson(supabase, rx.person_id);
  const meds = allMeds.filter((m) => m.prescription_id === rx.id);
  const today = vnToday().iso;

  return (
    <div className={s.stack}>
      <div className={s.personHero}>
        <span className={s.hiIco}>
          <Icon name="rx" />
        </span>
        <div className={s.personHeroMeta}>
          <h2 className={s.personHeroName}>{rx.title}</h2>
          <div className={s.personHeroSub}>
            Cấp ngày {formatDate(rx.issued_on)}
            {rx.issuer ? ` · ${rx.issuer}` : ""} · {formatNumber(meds.length)} thuốc
          </div>
        </div>
      </div>

      <div className={s.secTitle}>Thuốc trong đơn</div>

      {meds.length === 0 ? (
        <p className={s.emptyNote}>Chưa có thuốc trong đơn này.</p>
      ) : (
        <InsetGroup>
          {meds.map((m) => {
            const times = (m.schedules ?? [])
              .filter((sc) => sc.active)
              .map((sc) => timeToHHmm(sc.time_of_day))
              .sort();
            return (
              <InsetRow
                key={m.id}
                href={buildMedEditHref(m.id, { rx: rx.id, p: rx.person_id })}
                prefetch
                icon={<Icon name="pill" />}
                title={m.name}
                subtitle={`${m.dose_text}${
                  m.as_needed
                    ? " · dùng khi cần"
                    : m.end_date
                      ? ` · đến ${formatDate(m.end_date)}`
                      : m.until_empty
                        ? " · đến khi hết"
                        : " · dùng lâu dài"
                }`}
                extra={
                  <div className={s.medTimeLine}>
                    {times.length ? times.join(" · ") : "Chưa có giờ nhắc"}
                  </div>
                }
                chevron
              />
            );
          })}
        </InsetGroup>
      )}

      <Button
        variant="primary"
        href={`/meds/new?p=${rx.person_id}&rx=${rx.id}`}
        prefetch
        icon={<Icon name="plus" />}
      >
        Thêm thuốc vào đơn
      </Button>

      <details className={s.safetyDetails}>
        <summary className={s.safetySummary}>
          <span className={s.safetySummaryLeft}>
            <Icon name="rx" />
            <span>Sửa thông tin đơn (tiêu đề, ngày cấp, ghi chú)</span>
          </span>
          <svg
            className={s.safetyChev}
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
        </summary>
        <div className={s.safetyBody}>
          <RxForm
            personId={rx.person_id}
            rx={rx}
            defaultTitle={`Đơn ngày ${formatDate(today)}`}
            defaultIssued={today}
          />
        </div>
      </details>

      <div className={s.dangerCard}>
        <div className={s.dangerTitle}>
          <Icon name="trash" />
          <span>Xóa đơn thuốc</span>
        </div>
        <p className={s.dangerDesc}>
          Xóa đơn này.{" "}
          {meds.length > 0 ? "Thuốc trong đơn không bị mất" : "Đơn đang trống"} — chúng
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
    </div>
  );
}
