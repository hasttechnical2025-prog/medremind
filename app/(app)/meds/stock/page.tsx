import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getStockOverview, type StockMed } from "@/lib/data/meds";
import { stockStatus, type StockLevel } from "@/lib/stock";
import { formatNumber, formatDate } from "@/lib/format";
import { vnToday } from "@/lib/time";
import Icon from "../../Icon";
import styles from "../../ui.module.css";

export const dynamic = "force-dynamic";

const BADGE: Record<StockLevel, string> = {
  ok: "Đủ dùng",
  low: "Sắp hết",
  none: "Chưa theo dõi",
};

function StockRow({ med, today }: { med: StockMed; today: string }) {
  const s = stockStatus(med, today);
  const sub = [med.appearance, med.dose_text].filter(Boolean).join(" · ");
  const barCls =
    s.level === "low" ? styles.stkMedLow : s.level === "none" ? styles.stkMedNone : "";
  const qtyCls =
    s.level === "low" ? styles.stkQtyLow : s.level === "none" ? styles.stkQtyNa : "";
  const bdgCls =
    s.level === "low" ? styles.stkBdgLow : s.level === "none" ? styles.stkBdgNa : styles.stkBdgOk;

  return (
    <div className={`${styles.stkMed} ${barCls}`}>
      <span className={styles.stkBar} aria-hidden />
      <div className={styles.stkTop}>
        <div className={styles.stkName}>{med.name}</div>
        <div className={`${styles.stkQty} ${qtyCls}`}>
          {s.level === "none"
            ? "chưa nhập"
            : `còn ${formatNumber(med.stock_qty as number)} ${med.unit}`}
        </div>
      </div>
      {sub ? <div className={styles.stkSub}>{sub}</div> : null}
      <div className={styles.stkFoot}>
        <span className={`${styles.stkBdg} ${bdgCls}`}>{BADGE[s.level]}</span>
        {s.level === "none" ? (
          <Link href={`/meds/${med.id}`} prefetch className={styles.stkAddLink}>
            Nhập số còn lại ›
          </Link>
        ) : s.untilISO ? (
          <span className={styles.stkEta}>
            đủ dùng đến ~{formatDate(s.untilISO)}
            {s.level === "low" && s.daysLeft != null
              ? ` (${formatNumber(s.daysLeft)} ngày)`
              : ""}
          </span>
        ) : s.level === "low" ? (
          <span className={styles.stkEta}>kiểm tra để mua kịp</span>
        ) : null}
      </div>
    </div>
  );
}

export default async function StockPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string }>;
}) {
  const supabase = await createClient();
  const profile = await getMyProfile();
  if (!profile) return null;
  if (profile.role !== "admin") redirect("/");

  const { p } = await searchParams;
  const today = vnToday().iso;
  const meds = await getStockOverview(supabase);

  // Danh sách người (để lọc), theo thứ tự xuất hiện.
  const people: { id: string; name: string }[] = [];
  const seen = new Set<string>();
  for (const m of meds) {
    if (!seen.has(m.person_id)) {
      seen.add(m.person_id);
      people.push({ id: m.person_id, name: m.person_name });
    }
  }

  const activeP = p && seen.has(p) ? p : null;
  const shown = activeP ? meds.filter((m) => m.person_id === activeP) : meds;
  const lowCount = shown.filter((m) => stockStatus(m, today).level === "low").length;

  // Nhóm thuốc theo người, giữ thứ tự người.
  const byPerson = new Map<string, StockMed[]>();
  for (const m of shown) {
    const arr = byPerson.get(m.person_id);
    if (arr) arr.push(m);
    else byPerson.set(m.person_id, [m]);
  }

  return (
    <>
      <Link href="/meds" prefetch className={styles.backBtn}>
        <span className={styles.c} aria-hidden>‹</span> Người uống thuốc
      </Link>
      <h2 className={styles.sectionTitle}>
        <Icon name="track" className={styles.icoAcc} />
        Theo dõi thuốc
      </h2>

      {people.length > 1 ? (
        <div className={styles.stkFilters}>
          <Link
            href="/meds/stock"
            prefetch
            className={activeP ? styles.stkChip : `${styles.stkChip} ${styles.stkChipOn}`}
          >
            Tất cả
          </Link>
          {people.map((pp) => (
            <Link
              key={pp.id}
              href={`/meds/stock?p=${pp.id}`}
              prefetch
              className={
                activeP === pp.id ? `${styles.stkChip} ${styles.stkChipOn}` : styles.stkChip
              }
            >
              {pp.name}
            </Link>
          ))}
        </div>
      ) : null}

      {lowCount > 0 ? (
        <div className={styles.stkAlert}>
          <Icon name="alertTri" />
          <div>
            <b>
              {formatNumber(lowCount)} thuốc sắp hết.
            </b>{" "}
            Nên mua thêm.
          </div>
        </div>
      ) : null}

      {meds.length === 0 ? (
        <p className={styles.note}>Chưa có thuốc nào. Thêm thuốc ở trang từng người uống.</p>
      ) : null}

      {[...byPerson.entries()].map(([pid, list]) => (
        <section key={pid} className={styles.stkGroup}>
          {!activeP ? (
            <div className={styles.stkPhead}>{list[0].person_name}</div>
          ) : null}
          {list.map((m) => (
            <StockRow key={m.id} med={m} today={today} />
          ))}
        </section>
      ))}

      <p className={styles.footNote}>
        Màn này chỉ để xem. Sửa số còn lại ở trang từng thuốc. App không gợi ý liều — chỉ hiện con
        số và nhắc mua.
      </p>
    </>
  );
}
