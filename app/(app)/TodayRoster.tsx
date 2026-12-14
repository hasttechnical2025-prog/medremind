"use client";

import { useMemo, useState } from "react";
import type { DoseEvent } from "@/lib/types";
import { personTodayStatus, type TodayLevel } from "@/lib/doseStatus";
import TodayView from "./TodayView";
import Icon from "./Icon";
import styles from "./ui.module.css";

export type RosterPerson = { id: string; name: string; doses: DoseEvent[] };

// Màu + icon theo mức trạng thái (màu lấy từ tokens; đỏ/vàng/xám/teal).
const TONE: Record<TodayLevel, { color: string; sub: string; icon: string }> = {
  late: { color: "var(--bad)", sub: "var(--bad)", icon: "alert" },
  due: { color: "var(--warn)", sub: "var(--warn)", icon: "clock" },
  upcoming: { color: "var(--mute)", sub: "var(--mute)", icon: "clock" },
  done: { color: "var(--acc)", sub: "var(--mute)", icon: "check" },
};
const RANK: Record<TodayLevel, number> = { late: 0, due: 1, upcoming: 2, done: 3 };

/** Tab Hôm nay: danh sách người, mỗi thẻ bấm xổ ra chi tiết (một thẻ mở tại một lúc). */
export default function TodayRoster({
  people,
  canConfirm,
  isFollower,
  myId,
  alertAfterMinutes,
  missedAfterMinutes,
}: {
  people: RosterPerson[];
  canConfirm: boolean;
  isFollower: boolean;
  myId: string;
  alertAfterMinutes: number;
  missedAfterMinutes: number;
}) {
  const now = useMemo(() => new Date(), []);
  const rows = useMemo(
    () =>
      people
        .map((p) => ({ ...p, status: personTodayStatus(p.doses, now) }))
        .sort((a, b) => RANK[a.status.level] - RANK[b.status.level]),
    [people, now],
  );

  // Mặc định mở: nếu chỉ 1 người thì mở luôn; nhiều người thì mở người cần để ý nhất.
  const defaultOpen =
    people.length === 1
      ? (rows[0]?.id ?? null)
      : (rows.find((r) => r.status.level !== "done")?.id ?? null);
  const [openId, setOpenId] = useState<string | null>(defaultOpen);

  return (
    <div className={styles.roster}>
      {canConfirm && people.length > 1 ? (
        <p className={styles.pHint}>Bấm vào từng người để xem và xác nhận.</p>
      ) : null}

      {rows.map((r) => {
        const open = r.id === openId;
        const tone = TONE[r.status.level];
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
                  {r.status.label}
                </span>
              </span>
              <span className={styles.pRight}>
                {r.status.total > 0 ? (
                  <span className={styles.pCount} style={{ color: tone.color }}>
                    {r.status.done}/{r.status.total}
                  </span>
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
                <TodayView
                  personName={r.name}
                  showName={false}
                  canConfirm={canConfirm}
                  isFollower={isFollower}
                  myId={myId}
                  initialDoses={r.doses}
                  alertAfterMinutes={alertAfterMinutes}
                  missedAfterMinutes={missedAfterMinutes}
                  embedded
                />
              </div>
            ) : null}
          </div>
        );
      })}

      <p className={styles.clinNote}>
        App chỉ nhắc và ghi lại. App không thay lời dặn của bác sĩ hoặc dược sĩ.
      </p>
    </div>
  );
}
