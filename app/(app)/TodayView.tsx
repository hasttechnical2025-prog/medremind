"use client";

import { useEffect, useState, type ReactNode } from "react";
import { formatDate, formatDateTime, formatNumber, formatTime } from "@/lib/format";
import { vnTimeTodayToISO } from "@/lib/time";
import {
  findScheduledIntervalWarnings,
  type IntervalWarning,
} from "@/lib/asNeeded";
import {
  buoiInfo,
  slotConfirmState,
  todayHeroSummary,
  type BuoiKey,
  type ConfirmState,
} from "@/lib/doseStatus";
import type { AsNeededMed, DoseEvent } from "@/lib/types";
import AsNeededSection from "./AsNeededSection";
import Icon from "./Icon";
import Sheet from "./Sheet";
import { Badge, Button, ProgressBar } from "./ui";
import s from "./today.module.css";

type Slot = { key: string; scheduledAt: string; doses: DoseEvent[] };
type BuoiGroup = { key: BuoiKey; label: string; slots: Slot[] };

const BUOI_ICON: Record<BuoiKey, string> = {
  sang: "sunrise",
  trua: "sun",
  chieu: "sunset",
  toi: "moon",
};
const BUOI_LABEL: Record<BuoiKey, string> = {
  sang: "Sáng",
  trua: "Trưa",
  chieu: "Chiều",
  toi: "Tối",
};
const BUOI_ICO_CLS: Record<BuoiKey, string> = {
  sang: s.buoiSang,
  trua: s.buoiTrua,
  chieu: s.buoiChieu,
  toi: s.buoiToi,
};
const BUOI_ORDER: BuoiKey[] = ["sang", "trua", "chieu", "toi"];

function buildSlots(doses: DoseEvent[]): Slot[] {
  const map = new Map<string, Slot>();
  for (const d of doses) {
    const key = formatTime(d.scheduled_at);
    const cur = map.get(key);
    if (cur) cur.doses.push(d);
    else map.set(key, { key, scheduledAt: d.scheduled_at, doses: [d] });
  }
  return Array.from(map.values()).sort((a, b) =>
    a.scheduledAt < b.scheduledAt ? -1 : 1,
  );
}

function buildGroups(slots: Slot[]): BuoiGroup[] {
  const m = new Map<BuoiKey, Slot[]>();
  for (const slot of slots) {
    const b = buoiInfo(Number(slot.key.slice(0, 2))).key;
    const arr = m.get(b);
    if (arr) arr.push(slot);
    else m.set(b, [slot]);
  }
  return BUOI_ORDER.filter((k) => m.has(k)).map((k) => ({
    key: k,
    label: BUOI_LABEL[k],
    slots: m.get(k)!,
  }));
}

function computeInitialOpen(
  doses: DoseEvent[],
  now: Date,
  missedAfterMin: number,
  focusBuoi?: BuoiKey | null,
  expandAll?: boolean,
): Set<BuoiKey> {
  const groups = buildGroups(buildSlots(doses));
  if (expandAll) return new Set(groups.map((g) => g.key));
  const open = new Set<BuoiKey>();
  if (focusBuoi && groups.some((g) => g.key === focusBuoi)) {
    open.add(focusBuoi);
  }
  let due: BuoiKey | null = null;
  let soon: BuoiKey | null = null;
  for (const g of groups) {
    for (const slot of g.slots) {
      const st = slotConfirmState(slot.scheduledAt, slot.doses, now, missedAfterMin);
      if ((st === "due" || st === "late" || st === "missed") && !due) due = g.key;
      else if (st === "early" && !soon) soon = g.key;
    }
  }
  const pick = due ?? soon ?? groups[0]?.key ?? null;
  if (pick) open.add(pick);
  return open;
}

function ChevRight({ open }: { open: boolean }) {
  return (
    <svg
      className={open ? `${s.buoiChev} ${s.buoiChevOpen}` : s.buoiChev}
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
  );
}

function medMetaLine(d: DoseEvent): ReactNode {
  const m = d.medication;
  return (
    <>
      {m.dose_text}
      {m.appearance ? ` · ${m.appearance}` : ""}
    </>
  );
}

export type ConfirmSlotRequest = {
  slotKey: string;
  ids: string[];
  takenAtISO: string;
  takenHHmm: string;
  /** true = một chạm (đến giờ) có Hoàn tác 5s nổi; false = ghi ngay (đã qua Sheet sớm/muộn). */
  withUndo: boolean;
};

export default function TodayView({
  personName,
  canConfirm,
  isAdmin = false,
  isFollower,
  myId,
  doses,
  asNeeded = [],
  recentTakenByMed = {},
  now,
  alertAfterMinutes,
  missedAfterMinutes = 120,
  focusBuoi = null,
  singleMode = false,
  busySlot = null,
  slotErrors = {},
  confirmerNames = {},
  onConfirmSlot,
  onAsNeededLogged,
}: {
  personName: string;
  canConfirm: boolean;
  isAdmin?: boolean;
  isFollower: boolean;
  myId: string;
  doses: DoseEvent[];
  asNeeded?: AsNeededMed[];
  recentTakenByMed?: Record<string, string[]>;
  now: Date;
  alertAfterMinutes: number;
  missedAfterMinutes?: number;
  /** Buổi ưu tiên mở sẵn (khi bấm từ DueHero). */
  focusBuoi?: BuoiKey | null;
  /** Chế độ 1 người (bố/mẹ tự dùng): mở sẵn buổi để nhìn ngay. */
  singleMode?: boolean;
  busySlot?: string | null;
  slotErrors?: Record<string, string>;
  confirmerNames?: Record<string, string>;
  onConfirmSlot: (req: ConfirmSlotRequest) => void;
  onAsNeededLogged?: (medId: string, takenISO: string) => void;
}) {
  const [openSet, setOpenSet] = useState<Set<BuoiKey>>(() =>
    computeInitialOpen(doses, now, missedAfterMinutes, focusBuoi, singleMode),
  );
  // Bottom Sheet xác nhận uống sớm / muộn (thay hộp xác nhận chèn trong thẻ).
  const [extraSheet, setExtraSheet] = useState<{
    slot: Slot;
    early: boolean;
  } | null>(null);
  // Bottom Sheet cảnh báo C8 (thuốc có lịch có min_interval_minutes vừa uống quá gần — cảnh báo, không chặn).
  const [intervalWarnSheet, setIntervalWarnSheet] = useState<{
    req: ConfirmSlotRequest;
    warnings: IntervalWarning[];
  } | null>(null);

  useEffect(() => {
    if (focusBuoi) {
      setOpenSet((prev) => {
        if (prev.has(focusBuoi)) return prev;
        const next = new Set(prev);
        next.add(focusBuoi);
        return next;
      });
    }
  }, [focusBuoi]);

  const stateOf = (slot: Slot): ConfirmState =>
    slotConfirmState(slot.scheduledAt, slot.doses, now, missedAfterMinutes);

  const slots = buildSlots(doses);
  const groups = buildGroups(slots);
  const total = doses.length;
  const done = doses.filter((d) => d.status === "taken").length;

  function toggleBuoi(k: BuoiKey) {
    setOpenSet((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  }

  function pendingIds(slot: Slot) {
    return slot.doses.filter((d) => d.status !== "taken").map((d) => d.id);
  }

  function dispatchWithIntervalCheck(slot: Slot, req: ConfirmSlotRequest) {
    const pendingMeds = slot.doses
      .filter((d) => d.status !== "taken")
      .map((d) => ({
        id: d.medication.id,
        name: d.medication.name,
        minIntervalMinutes: d.medication.min_interval_minutes,
      }));
    const warnings = findScheduledIntervalWarnings({
      pendingMeds,
      recentTakenByMed,
      candidateISO: req.takenAtISO,
    });
    if (warnings.length > 0) {
      setIntervalWarnSheet({ req, warnings });
      return;
    }
    onConfirmSlot(req);
  }

  function handleOneTap(slot: Slot) {
    const ids = pendingIds(slot);
    if (!ids.length) return;
    const hhmm = formatTime(new Date());
    dispatchWithIntervalCheck(slot, {
      slotKey: slot.key,
      ids,
      takenAtISO: vnTimeTodayToISO(hhmm),
      takenHHmm: hhmm,
      withUndo: true,
    });
  }

  function handleConfirmExtra() {
    if (!extraSheet) return;
    const slot = extraSheet.slot;
    const ids = pendingIds(slot);
    setExtraSheet(null);
    if (!ids.length) return;
    const hhmm = formatTime(new Date());
    dispatchWithIntervalCheck(slot, {
      slotKey: slot.key,
      ids,
      takenAtISO: vnTimeTodayToISO(hhmm),
      takenHHmm: hhmm,
      withUndo: false,
    });
  }

  function renderTakenRow(d: DoseEvent) {
    const mine = d.confirmed_by === myId;
    const when = d.taken_at ? formatTime(d.taken_at) : "";
    const who =
      !mine && d.confirmed_by && confirmerNames[d.confirmed_by]
        ? confirmerNames[d.confirmed_by]
        : "";
    return (
      <div className={s.takenRow} key={d.id}>
        <span className={s.takenCheck} aria-hidden="true">
          <Icon name="check" />
        </span>
        <span className={s.takenName}>
          {d.medication.name}
          {who ? <span className={s.takenWho}> · {who}</span> : null}
        </span>
        <span className={s.takenTime}>{when}</span>
      </div>
    );
  }

  function renderMedRow(d: DoseEvent, sub?: string) {
    return (
      <div className={s.medRow} key={d.id}>
        <span className={s.medDot} aria-hidden="true" />
        <div className={s.medBody}>
          <div className={s.medName}>
            <span>{d.medication.name}</span>
            {d.medication.is_critical ? <Badge tone="crit">Quan trọng</Badge> : null}
          </div>
          <div className={s.medDesc}>{medMetaLine(d)}</div>
          {sub ? <div className={s.medDesc}>{sub}</div> : null}
        </div>
      </div>
    );
  }

  function renderMissedRow(d: DoseEvent, slotKey: string) {
    const note = d.medication.missed_dose_note?.trim();
    return (
      <div key={d.id} className={s.medRow}>
        <span className={s.missDot} aria-hidden="true">
          !
        </span>
        <div className={s.medBody}>
          <div className={s.medName}>
            <span>{d.medication.name}</span>
            {d.medication.is_critical ? <Badge tone="crit">Quan trọng</Badge> : null}
          </div>
          <div className={s.medDesc}>{medMetaLine(d)}</div>
          <div className={s.missTag}>Bỏ lỡ · lịch {slotKey}</div>
          <div className={s.fgNote}>
            <strong>Nếu quên liều:</strong> {note || "Hỏi bác sĩ hoặc dược sĩ."}
          </div>
        </div>
      </div>
    );
  }

  function renderSlotBody(slot: Slot, showSlotTime: boolean) {
    const st = stateOf(slot);
    const takenDoses = slot.doses.filter((d) => d.status === "taken");
    const pendDoses = slot.doses.filter((d) => d.status !== "taken");
    const err = slotErrors[slot.key];

    const timeHeader = showSlotTime ? (
      <div className={s.slotTimeTag}>Khung {slot.key}</div>
    ) : null;

    if (st === "done") {
      return (
        <>
          {timeHeader}
          {slot.doses.map(renderTakenRow)}
        </>
      );
    }

    if (!canConfirm) {
      return (
        <>
          {timeHeader}
          {takenDoses.map(renderTakenRow)}
          {pendDoses.map((d) =>
            st === "missed"
              ? renderMissedRow(d, slot.key)
              : renderMedRow(d, "Chưa uống"),
          )}
        </>
      );
    }

    // BỎ LỠ: tuyệt đối không có nút uống bù; hiển thị lời dặn nguyên văn.
    if (st === "missed") {
      return (
        <>
          {timeHeader}
          {takenDoses.map(renderTakenRow)}
          {pendDoses.map((d) => renderMissedRow(d, slot.key))}
        </>
      );
    }

    if (st === "due") {
      return (
        <>
          {timeHeader}
          {takenDoses.map(renderTakenRow)}
          {pendDoses.map((d) => renderMedRow(d))}
          {err ? (
            <div className={s.errMsg} role="alert">
              {err}
            </div>
          ) : null}
          <div className={s.slotAction}>
            <Button
              variant="primary"
              icon={<Icon name="check" />}
              disabled={busySlot === slot.key}
              onClick={() => handleOneTap(slot)}
            >
              Xác nhận đã uống
            </Button>
          </div>
        </>
      );
    }

    const early = st === "early";
    return (
      <>
        {timeHeader}
        {takenDoses.map(renderTakenRow)}
        {pendDoses.map((d) => renderMedRow(d))}
        {err ? (
          <div className={s.errMsg} role="alert">
            {err}
          </div>
        ) : null}
        <div className={s.slotAction}>
          <Button
            variant="secondary"
            icon={<Icon name="clock" />}
            disabled={busySlot === slot.key}
            onClick={() => setExtraSheet({ slot, early })}
          >
            {early ? "Ghi uống sớm…" : "Ghi uống muộn…"}
          </Button>
        </div>
      </>
    );
  }

  if (!total) {
    return (
      <div className={s.stack}>
        {singleMode ? (
          <div className={s.sumPersonCard}>
            <Icon name="person" />
            <span>{personName}</span>
          </div>
        ) : null}
        {isFollower ? (
          <div className={s.roBanner}>
            <Icon name="eye" />
            <span>
              Chế độ chỉ xem. Bạn được báo khi {personName} quá{" "}
              {formatNumber(alertAfterMinutes)} phút chưa xác nhận.
            </span>
          </div>
        ) : null}
        {asNeeded.length > 0 ? (
          <AsNeededSection
            personName={personName}
            meds={asNeeded}
            now={now}
            canConfirm={canConfirm}
            isAdmin={isAdmin}
            onLogged={(medId, takenISO) => onAsNeededLogged?.(medId, takenISO)}
          />
        ) : (
          <p className={s.emptyNote}>Hôm nay không có lịch uống thuốc.</p>
        )}
      </div>
    );
  }

  const pct = Math.round((done / total) * 100);
  const hero = todayHeroSummary(doses, now, missedAfterMinutes);
  const leadClass =
    hero.tone === "bad"
      ? `${s.sumLead} ${s.sumLeadBad}`
      : hero.tone === "due"
        ? `${s.sumLead} ${s.sumLeadDue}`
        : s.sumLead;
  const nowHHmm = formatTime(now);
  const todayStr = formatDate(now);

  return (
    <div className={s.stack}>
      {isFollower ? (
        <div className={s.roBanner}>
          <Icon name="eye" />
          <span>
            Chế độ chỉ xem. Bạn được báo khi {personName} quá{" "}
            {formatNumber(alertAfterMinutes)} phút chưa xác nhận.
          </span>
        </div>
      ) : null}

      <div className={s.sumCard}>
        <div className={s.sumRing}>
          {formatNumber(done)}/{formatNumber(total)}
        </div>
        <div className={s.sumMeta}>
          {singleMode ? (
            <div className={s.sumPerson}>
              <Icon name="person" />
              <span>{personName}</span>
            </div>
          ) : null}
          <div className={leadClass}>{hero.lead}</div>
          {hero.sub ? <div className={s.sumSub}>{hero.sub}</div> : null}
          <div className={hero.sub ? undefined : s.sumBarWrap}>
            <ProgressBar value={pct} />
          </div>
        </div>
      </div>

      {groups.map((g) => {
        const open = openSet.has(g.key);
        let takenN = 0;
        let pendN = 0;
        let missedN = 0;
        let hasDue = false;
        let hasLate = false;
        for (const slot of g.slots) {
          const st = stateOf(slot);
          if (st === "due") hasDue = true;
          if (st === "late") hasLate = true;
          for (const d of slot.doses) {
            if (d.status === "taken") takenN++;
            else if (st === "missed") missedN++;
            else pendN++;
          }
        }

        let badgeLabel = "Đã uống";
        let badgeTone: "ok" | "due" | "late" | "mute" = "ok";
        if (hasDue) {
          badgeLabel = "Đến giờ";
          badgeTone = "due";
        } else if (hasLate) {
          badgeLabel = "Muộn";
          badgeTone = "late";
        } else if (missedN > 0) {
          badgeLabel = `Bỏ lỡ ${formatNumber(missedN)}`;
          badgeTone = "late";
        } else if (pendN > 0) {
          badgeLabel = "Sắp tới";
          badgeTone = "mute";
        }

        const parts: string[] = [];
        if (takenN) parts.push(`${formatNumber(takenN)} đã uống`);
        if (missedN) parts.push(`${formatNumber(missedN)} bỏ lỡ`);
        if (pendN)
          parts.push(
            hasDue || hasLate
              ? `còn ${formatNumber(pendN)} loại`
              : `${formatNumber(pendN)} loại`,
          );
        const times = g.slots.map((slot) => slot.key).join(" · ");

        return (
          <section
            key={g.key}
            className={
              hasDue || hasLate ? `${s.buoiCard} ${s.buoiCardDue}` : s.buoiCard
            }
          >
            <button
              type="button"
              className={s.buoiHead}
              aria-expanded={open}
              onClick={() => toggleBuoi(g.key)}
            >
              <span className={`${s.buoiIco} ${BUOI_ICO_CLS[g.key]}`}>
                <Icon name={BUOI_ICON[g.key]} />
              </span>
              <span className={s.buoiMeta}>
                <span className={s.buoiName}>
                  <span>{g.label}</span>
                  <span className={s.buoiTime}>{times}</span>
                </span>
                <span className={s.buoiSub}>{parts.join(" · ") || "—"}</span>
              </span>
              <span className={s.buoiRight}>
                <Badge tone={badgeTone}>{badgeLabel}</Badge>
                <ChevRight open={open} />
              </span>
            </button>

            {open ? (
              <div className={s.buoiBody}>
                {g.slots.map((slot) => (
                  <div key={slot.key} className={s.slotBlock}>
                    {renderSlotBody(slot, g.slots.length > 1)}
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        );
      })}

      {asNeeded.length > 0 ? (
        <AsNeededSection
          personName={personName}
          meds={asNeeded}
          now={now}
          canConfirm={canConfirm}
          isAdmin={isAdmin}
          onLogged={(medId, takenISO) => onAsNeededLogged?.(medId, takenISO)}
        />
      ) : null}

      <Sheet
        open={intervalWarnSheet != null}
        onClose={() => setIntervalWarnSheet(null)}
        title="Cảnh báo khoảng cách tối thiểu"
      >
        {intervalWarnSheet ? (
          <>
            <div className={s.dangerAlert} role="alert">
              <div className={s.dangerAlertHead}>
                <Icon name="alertTri" />
                <span>Chưa đủ giãn cách so với lần uống trước</span>
              </div>
              {intervalWarnSheet.warnings.map((w) => (
                <p key={w.medId} className={s.dangerAlertLine}>
                  <strong>{w.medName}</strong>: vừa uống lúc{" "}
                  <strong>{formatDateTime(w.lastTakenISO)}</strong> — mới cách{" "}
                  <strong>{formatNumber(w.minutesSinceLast)} phút</strong> (mốc tối
                  thiểu {formatNumber(w.minIntervalMinutes)} phút). Mốc kế tiếp:{" "}
                  <strong>{formatDateTime(w.nextAllowedAtISO)}</strong>.
                </p>
              ))}
              <p className={s.dangerAlertHint}>
                Cảnh báo theo mốc quản trị đã nhập; liều theo lịch vẫn có thể xác nhận
                nếu đúng hướng dẫn bác sĩ/dược sĩ.
              </p>
            </div>
            <div className={s.sheetActions}>
              <Button
                variant="secondary"
                onClick={() => setIntervalWarnSheet(null)}
              >
                Hủy
              </Button>
              <Button
                variant="danger"
                icon={<Icon name="check" />}
                onClick={() => {
                  const req = intervalWarnSheet.req;
                  setIntervalWarnSheet(null);
                  onConfirmSlot(req);
                }}
              >
                Vẫn xác nhận
              </Button>
            </div>
          </>
        ) : null}
      </Sheet>

      <Sheet
        open={extraSheet != null}
        onClose={() => setExtraSheet(null)}
        title={extraSheet?.early ? "Ghi uống sớm?" : "Ghi uống muộn?"}
      >
        {extraSheet ? (
          <>
            <p className={s.sheetDesc}>
              <strong>{personName}</strong> · buổi{" "}
              {
                BUOI_LABEL[
                  buoiInfo(Number(extraSheet.slot.key.slice(0, 2))).key
                ]
              }{" "}
              · lịch <strong>{extraSheet.slot.key}</strong>.
              <br />
              {extraSheet.early
                ? `Bây giờ mới ${nowHHmm} — còn sớm hơn giờ nhắc.`
                : `Bây giờ ${nowHHmm} — đã quá giờ nhắc.`}
            </p>
            <div className={s.sheetTimeBox}>
              Giờ uống sẽ ghi nhận: <strong>{nowHHmm}</strong> ({todayStr})
            </div>
            <div className={s.sheetActions}>
              <Button variant="secondary" onClick={() => setExtraSheet(null)}>
                Hủy
              </Button>
              <Button
                variant="primary"
                icon={<Icon name="check" />}
                onClick={handleConfirmExtra}
              >
                Xác nhận
              </Button>
            </div>
          </>
        ) : null}
      </Sheet>
    </div>
  );
}
