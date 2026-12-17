"use client";

import { useMemo, useState } from "react";
import type { DoseEvent } from "@/lib/types";
import {
  personTodayStatus,
  slotConfirmState,
  buoiInfo,
  type TodayLevel,
} from "@/lib/doseStatus";
import { formatTime } from "@/lib/format";
import TodayView from "./TodayView";
import Icon from "./Icon";
import { Avatar, ProgressBar } from "./ui";
import styles from "./ui.module.css";

export type RosterPerson = { id: string; name: string; doses: DoseEvent[] };

// Màu theo mức trạng thái (dải trái + màu chữ phụ). Màu lấy từ tokens.
const TONE: Record<TodayLevel, { color: string; sub: string }> = {
  late: { color: "var(--bad)", sub: "var(--bad)" },
  due: { color: "var(--warn)", sub: "var(--warn)" },
  upcoming: { color: "var(--mute)", sub: "var(--mute)" },
  done: { color: "var(--acc)", sub: "var(--mute)" },
};
const RANK: Record<TodayLevel, number> = { late: 0, due: 1, upcoming: 2, done: 3 };

type HeroPick = {
  personId: string;
  personName: string;
  timeKey: string;
  buoi: string;
  medName: string;
  extra: number;
};

/** Tìm liều cần uống kế tiếp (slot đang "đến giờ"/"muộn") để hiện DueHero. */
function pickNextDue(
  people: RosterPerson[],
  now: Date,
  missedAfterMin: number,
): HeroPick | null {
  let best: { sev: number; at: string; pick: HeroPick } | null = null;
  for (const p of people) {
    const slots = new Map<string, DoseEvent[]>();
    for (const d of p.doses) {
      const k = formatTime(d.scheduled_at);
      const arr = slots.get(k);
      if (arr) arr.push(d);
      else slots.set(k, [d]);
    }
    for (const [k, ds] of slots) {
      const at = ds[0].scheduled_at;
      const st = slotConfirmState(at, ds, now, missedAfterMin);
      if (st === "done" || st === "missed") continue; // đã xong/bỏ lỡ: không đưa vào hero
      // Ưu tiên: muộn > đến giờ > sắp tới (vẫn hiện "liều kế tiếp" khi chưa tới giờ).
      const sev = st === "late" ? 0 : st === "due" ? 1 : 2;
      const pending = ds.filter((d) => d.status !== "taken");
      const first = pending[0] ?? ds[0];
      const pick: HeroPick = {
        personId: p.id,
        personName: p.name,
        timeKey: k,
        buoi: buoiInfo(Number(k.slice(0, 2))).label.toLowerCase(),
        medName: first.medication.name,
        extra: Math.max(0, pending.length - 1),
      };
      if (!best || sev < best.sev || (sev === best.sev && at < best.at)) {
        best = { sev, at, pick };
      }
    }
  }
  return best?.pick ?? null;
}

/** Tab Hôm nay: thẻ "Cần uống tiếp theo" + danh sách người, mỗi thẻ bấm xổ ra chi tiết. */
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

  const hero = useMemo(
    () => (canConfirm ? pickNextDue(people, now, missedAfterMinutes) : null),
    [people, now, canConfirm, missedAfterMinutes],
  );

  // Mặc định: 1 người thì mở luôn (vào thẳng chi tiết); nhiều người thì gập gọn
  // như mockup #1 (tổng quan phẳng + DueHero), bấm người mới xổ ra.
  const defaultOpen = people.length === 1 ? (rows[0]?.id ?? null) : null;
  const [openId, setOpenId] = useState<string | null>(defaultOpen);

  function openPerson(id: string) {
    setOpenId(id);
    requestAnimationFrame(() => {
      document
        .getElementById(`today-person-${id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  return (
    <div className={styles.roster}>
      {hero ? (
        <button
          type="button"
          className={styles.dueHero}
          onClick={() => openPerson(hero.personId)}
          aria-label={`Mở ${hero.personName} để xác nhận liều ${hero.timeKey}`}
        >
          <div className={styles.dhLead}>
            <Icon name="clock" /> Cần uống tiếp theo — {hero.timeKey}
          </div>
          <div className={styles.dhMed}>
            {hero.personName} · {hero.medName}
            {hero.extra > 0 ? ` +${hero.extra} loại` : ""}
          </div>
          <div className={styles.dhSub}>Cữ {hero.buoi}</div>
          <div className={styles.dhGo}>
            <span>Bấm để xem và xác nhận</span>
            <span className={styles.dhArrow} aria-hidden>›</span>
          </div>
        </button>
      ) : null}

      {canConfirm && people.length > 1 ? (
        <div className={styles.grpTitle}>Theo dõi trong ngày</div>
      ) : null}

      {rows.map((r) => {
        const open = r.id === openId;
        const tone = TONE[r.status.level];
        const hasTotal = r.status.total > 0;
        return (
          <div
            key={r.id}
            id={`today-person-${r.id}`}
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
              <Avatar name={r.name} muted={!hasTotal} />
              <span className={styles.pMid}>
                <span className={styles.pName}>{r.name}</span>
                <span className={styles.pSub} style={{ color: tone.sub }}>
                  {r.status.label}
                </span>
                {hasTotal ? (
                  <ProgressBar
                    value={Math.round((r.status.done / r.status.total) * 100)}
                  />
                ) : null}
              </span>
              <span className={styles.pRight}>
                {hasTotal ? (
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
