"use client";

import { useMemo, useState } from "react";
import type { DoseEvent } from "@/lib/types";
import {
  adherenceBadge,
  adherenceSummary,
  type BadgeKind,
  type HistoryLevel,
} from "@/lib/doseStatus";
import { formatDate, formatLongDate, formatTime } from "@/lib/format";
import Icon from "../Icon";
import HistoryAdminRow from "./HistoryAdminRow";
import styles from "../ui.module.css";

export type HistoryPerson = { id: string; name: string; doses: DoseEvent[] };

const WINDOW_DAYS = 30;

// Màu + icon đầu thẻ theo mức tuân thủ (đỏ=bỏ lỡ, vàng=trễ/sớm, teal=đúng giờ, xám=chưa có).
const TONE: Record<HistoryLevel, { color: string; sub: string; icon: string }> = {
  bad: { color: "var(--bad)", sub: "var(--bad)", icon: "alert" },
  warn: { color: "var(--warn)", sub: "var(--warn)", icon: "clock" },
  ok: { color: "var(--acc)", sub: "var(--mute)", icon: "check" },
  none: { color: "var(--mute)", sub: "var(--mute)", icon: "clock" },
};
const RANK: Record<HistoryLevel, number> = { bad: 0, warn: 1, ok: 2, none: 3 };

// Chấm trạng thái từng dòng (gọn; giờ uống + icon là đủ hiểu).
const STAT: Record<BadgeKind, { icon: string; dot: string }> = {
  ok: { icon: "check", dot: styles.statOk },
  late: { icon: "clock", dot: styles.statLate },
  due: { icon: "clock", dot: styles.statDue },
  bad: { icon: "xCircle", dot: styles.statLate },
  mute: { icon: "clock", dot: "" },
};

type Group = { key: string; header: string; rows: DoseEvent[] };

function groupByDate(doses: DoseEvent[]): Group[] {
  const groups: Group[] = [];
  for (const r of doses) {
    const key = formatDate(r.scheduled_at);
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = { key, header: formatLongDate(r.scheduled_at), rows: [] };
      groups.push(g);
    }
    g.rows.push(r);
  }
  return groups;
}

// Tóm tắt một ngày cho đầu mục gập: chỉ ĐẾM (không phán xét y khoa). Ví dụ:
// "3 liều · Trễ 2 · Sớm 1" hoặc "2 liều · Đúng giờ".
function dayMini(rows: DoseEvent[]): string {
  let ok = 0;
  let late = 0;
  let early = 0;
  let missed = 0;
  for (const d of rows) {
    const k = adherenceBadge(d.status, d.scheduled_at, d.taken_at).kind;
    if (k === "bad") missed++;
    else if (k === "late") late++;
    else if (k === "due") early++;
    else if (k === "ok") ok++;
  }
  const total = ok + late + early + missed;
  const parts: string[] = [];
  if (missed > 0) parts.push(`Bỏ lỡ ${missed}`);
  if (late > 0) parts.push(`Trễ ${late}`);
  if (early > 0) parts.push(`Sớm ${early}`);
  return `${total} liều · ${parts.length ? parts.join(" · ") : "Đúng giờ"}`;
}

/** Tab Lịch sử: danh sách người, bấm xổ ra lịch sử theo ngày (một thẻ mở tại một lúc). */
export default function HistoryRoster({
  people,
  isAdmin,
}: {
  people: HistoryPerson[];
  isAdmin: boolean;
}) {
  const now = useMemo(() => new Date(), []);

  const rows = useMemo(() => {
    const startMs = now.getTime() - WINDOW_DAYS * 86400000;
    return people
      .map((p) => {
        const recent = p.doses.filter(
          (d) => new Date(d.scheduled_at).getTime() >= startMs,
        );
        return {
          ...p,
          summary: adherenceSummary(p.doses, now, WINDOW_DAYS),
          recent,
          hasOlder: p.doses.length > recent.length,
        };
      })
      .sort((a, b) => RANK[a.summary.level] - RANK[b.summary.level]);
  }, [people, now]);

  // Mặc định mở: 1 người thì mở luôn; nhiều người thì mở người có bỏ lỡ/trễ đầu tiên.
  const defaultOpen =
    people.length === 1
      ? (rows[0]?.id ?? null)
      : (rows.find(
          (r) => r.summary.level === "bad" || r.summary.level === "warn",
        )?.id ?? null);

  const [openId, setOpenId] = useState<string | null>(defaultOpen);
  const [allIds, setAllIds] = useState<Set<string>>(() => new Set());
  // Gập theo ngày: mặc định ngày mới nhất (index 0) mở, ngày cũ thu lại; người dùng tự gập/mở.
  const [dayOverride, setDayOverride] = useState<Record<string, boolean>>({});
  const isDayOpen = (key: string, index: number) =>
    key in dayOverride ? dayOverride[key] : index === 0;
  const toggleDay = (key: string, index: number) =>
    setDayOverride((o) => ({ ...o, [key]: !(key in o ? o[key] : index === 0) }));

  return (
    <div className={styles.roster}>
      {rows.map((r) => {
        const open = r.id === openId;
        const showAll = allIds.has(r.id);
        const tone = TONE[r.summary.level];
        const groups = groupByDate(showAll ? r.doses : r.recent);
        return (
          <div
            key={r.id}
            className={open ? `${styles.pCard} ${styles.pOpen}` : styles.pCard}
          >
            <span
              className={styles.pBar}
              style={{ background: tone.color }}
              aria-hidden
            />
            <button
              type="button"
              className={styles.pHead}
              aria-expanded={open}
              onClick={() => setOpenId(open ? null : r.id)}
            >
              <span className={styles.pIcon} style={{ background: tone.color }}>
                <Icon name={tone.icon} className={styles.icoPlain} />
              </span>
              <span className={styles.pMid}>
                <span className={styles.pName}>{r.name}</span>
                <span className={styles.pSub} style={{ color: tone.sub }}>
                  {r.summary.label}
                </span>
              </span>
              <span className={styles.pRight}>
                {r.doses.length > 0 ? (
                  <span className={styles.pTotal}>{r.doses.length} lần</span>
                ) : null}
                <svg
                  className={styles.pChev}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </span>
            </button>

            {open ? (
              <div className={styles.pBody}>
                {groups.length === 0 ? (
                  <p className={styles.note}>
                    {r.hasOlder
                      ? `Không có lần nào trong ${WINDOW_DAYS} ngày gần đây.`
                      : "Chưa có lần uống nào."}
                  </p>
                ) : (
                  groups.map((g, gi) => {
                    const dayKey = `${r.id}|${g.key}`;
                    const dOpen = isDayOpen(dayKey, gi);
                    return (
                    <section
                      key={g.key}
                      className={dOpen ? `${styles.dGroup} ${styles.dOpen}` : styles.dGroup}
                    >
                      <button
                        type="button"
                        className={styles.dBtn}
                        aria-expanded={dOpen}
                        onClick={() => toggleDay(dayKey, gi)}
                      >
                        <svg
                          className={styles.dChev}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2.2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden
                        >
                          <path d="M9 6l6 6-6 6" />
                        </svg>
                        <span className={styles.dLbl}>{g.header}</span>
                        <span className={styles.dMini}>{dayMini(g.rows)}</span>
                      </button>
                      {dOpen
                        ? g.rows.map((d) => {
                        const badge = adherenceBadge(
                          d.status,
                          d.scheduled_at,
                          d.taken_at,
                        );
                        const when = d.taken_at ? formatTime(d.taken_at) : "—";
                        const stat = STAT[badge.kind];
                        return (
                          <div className={styles.hrow} key={d.id}>
                            <div className={styles.hname}>{d.medication.name}</div>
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
                                Lịch {formatTime(d.scheduled_at)}
                              </span>
                              {isAdmin ? (
                                <HistoryAdminRow
                                  eventId={d.id}
                                  status={d.status}
                                  takenAt={d.taken_at}
                                />
                              ) : null}
                            </div>
                          </div>
                        );
                          })
                        : null}
                    </section>
                    );
                  })
                )}

                {r.hasOlder ? (
                  <button
                    type="button"
                    className={styles.moreBtn}
                    onClick={() =>
                      setAllIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(r.id)) next.delete(r.id);
                        else next.add(r.id);
                        return next;
                      })
                    }
                  >
                    {showAll
                      ? `Thu gọn (${WINDOW_DAYS} ngày gần đây)`
                      : `Xem toàn bộ (${r.doses.length} lần)`}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
