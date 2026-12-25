import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getStockOverview, type StockMed } from "@/lib/data/meds";
import { stockStatus, type StockLevel } from "@/lib/stock";
import { buildMedEditHref } from "@/lib/nav";
import { formatNumber, formatDate } from "@/lib/format";
import { vnToday } from "@/lib/time";
import Icon from "../../Icon";
import { Badge, InsetGroup, InsetRow, type BadgeTone, type IconBoxTone } from "../../ui";
import s from "../meds.module.css";

export const dynamic = "force-dynamic";

const BADGE_LABEL: Record<StockLevel, string> = {
  ok: "Đủ dùng",
  low: "Sắp hết",
  until_empty: "Đến khi hết",
  empty: "Đã hết",
  none: "Chưa theo dõi",
};

const BADGE_TONE: Record<StockLevel, BadgeTone> = {
  ok: "ok",
  low: "due",
  until_empty: "mute",
  empty: "mute",
  none: "mute",
};

const ICON_TONE: Record<StockLevel, IconBoxTone> = {
  ok: "acc",
  low: "warn",
  until_empty: "acc",
  empty: "mute",
  none: "mute",
};

const EDGE_COLOR: Record<StockLevel, string> = {
  ok: "var(--acc)",
  low: "var(--warn)",
  until_empty: "var(--acc)",
  empty: "var(--sec-bd)",
  none: "var(--sec-bd)",
};

function StockInsetRow({
  med,
  today,
  activeP,
}: {
  med: StockMed;
  today: string;
  activeP: string | null;
}) {
  const st = stockStatus(med, today);
  const qtyText =
    st.level === "none"
      ? "Chưa nhập số còn lại"
      : `Còn ${formatNumber(med.stock_qty as number)} ${med.unit}`;
  let etaText = "";
  if (st.level === "empty") {
    etaText = "vào thuốc để ngừng nếu đã xong";
  } else if (st.level === "until_empty") {
    if (st.untilISO) {
      etaText = `dự kiến hết ~${formatDate(st.untilISO)}`;
    }
  } else if (st.level !== "none") {
    if (st.untilISO) {
      etaText = `đủ dùng đến ~${formatDate(st.untilISO)}${
        st.level === "low" && st.daysLeft != null
          ? ` (${formatNumber(st.daysLeft)} ngày)`
          : ""
      }`;
    } else if (st.level === "low") {
      etaText = "kiểm tra để mua kịp";
    }
  }
  const subParts = [qtyText, etaText].filter(Boolean);

  return (
    <InsetRow
      href={buildMedEditHref(med.id, { from: "stock", p: activeP })}
      prefetch
      statusColor={EDGE_COLOR[st.level]}
      icon={<Icon name="box" />}
      iconTone={ICON_TONE[st.level]}
      title={med.name}
      subtitle={subParts.join(" · ")}
      trailing={<Badge tone={BADGE_TONE[st.level]}>{BADGE_LABEL[st.level]}</Badge>}
      chevron
    />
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

  const byPerson = new Map<string, StockMed[]>();
  for (const m of shown) {
    const arr = byPerson.get(m.person_id);
    if (arr) arr.push(m);
    else byPerson.set(m.person_id, [m]);
  }

  return (
    <div className={s.stack}>
      {people.length > 1 ? (
        <div className={s.filterRow}>
          <Link
            href="/meds/stock"
            replace
            prefetch
            className={activeP ? s.filterChip : `${s.filterChip} ${s.filterChipOn}`}
          >
            Tất cả
          </Link>
          {people.map((pp) => (
            <Link
              key={pp.id}
              href={`/meds/stock?p=${pp.id}`}
              replace
              prefetch
              className={
                activeP === pp.id
                  ? `${s.filterChip} ${s.filterChipOn}`
                  : s.filterChip
              }
            >
              {pp.name}
            </Link>
          ))}
        </div>
      ) : null}

      {lowCount > 0 ? (
        <div className={s.warnBanner}>
          <Icon name="alertTri" />
          <span>
            <strong>{formatNumber(lowCount)} thuốc sắp hết.</strong> Nên chuẩn bị mua
            thêm.
          </span>
        </div>
      ) : null}

      {meds.length === 0 ? (
        <p className={s.emptyNote}>
          Chưa có thuốc nào. Thêm thuốc ở trang từng người uống.
        </p>
      ) : null}

      {[...byPerson.entries()].map(([pid, list]) => (
        <section key={pid} className={s.stack} style={{ gap: "8px" }}>
          {!activeP ? <div className={s.secTitle}>{list[0].person_name}</div> : null}
          <InsetGroup>
            {list.map((m) => (
              <StockInsetRow key={m.id} med={m} today={today} activeP={activeP} />
            ))}
          </InsetGroup>
        </section>
      ))}

      <p className={s.footNote}>
        Chạm vào một thuốc để cập nhật số còn lại. App không gợi ý liều — chỉ hiển thị
        con số và nhắc mua.
      </p>
    </div>
  );
}
