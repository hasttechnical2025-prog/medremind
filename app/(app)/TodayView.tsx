"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { getDosesByIds } from "@/lib/data/doses";
import { formatTime } from "@/lib/format";
import { vnTimeTodayToISO } from "@/lib/time";
import {
  buoiInfo,
  slotConfirmState,
  type BuoiKey,
  type ConfirmState,
} from "@/lib/doseStatus";
import type { DoseEvent } from "@/lib/types";
import Icon from "./Icon";
import styles from "./ui.module.css";

// Số giây được phép "Hoàn tác" sau khi bấm một chạm (chống bấm nhầm). Trong khoảng
// này chưa gửi lên server; hết giờ (hoặc rời màn) mới ghi — nên hoàn tác là tức thì,
// không cần gọi server đảo ngược.
const UNDO_SECONDS = 5;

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
// Lớp dải màu theo buổi cho thẻ buổi (vạch + nền + tên). Màu lấy từ tokens.css.
const BUOI_GROUP_CLS: Record<BuoiKey, string> = {
  sang: styles.gSang,
  trua: styles.gTrua,
  chieu: styles.gChieu,
  toi: styles.gToi,
};
const BUOI_ORDER: BuoiKey[] = ["sang", "trua", "chieu", "toi"];

function mapRpcError(message: string): string {
  switch (message) {
    case "forbidden":
      return "Bạn không có quyền xác nhận.";
    case "taken_at_in_future":
      return "Giờ uống không thể ở tương lai.";
    case "taken_at_too_old":
      return "Giờ uống quá cũ. Nhờ quản trị viên ghi giúp.";
    case "not_authenticated":
      return "Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.";
    default:
      return "Chưa lưu được. Kiểm tra mạng và thử lại.";
  }
}

function buildSlots(doses: DoseEvent[]): Slot[] {
  const map = new Map<string, Slot>();
  for (const d of doses) {
    const key = formatTime(d.scheduled_at);
    const s = map.get(key);
    if (s) s.doses.push(d);
    else map.set(key, { key, scheduledAt: d.scheduled_at, doses: [d] });
  }
  return Array.from(map.values()).sort((a, b) =>
    a.scheduledAt < b.scheduledAt ? -1 : 1,
  );
}

function buildGroups(slots: Slot[]): BuoiGroup[] {
  const m = new Map<BuoiKey, Slot[]>();
  for (const s of slots) {
    const b = buoiInfo(Number(s.key.slice(0, 2))).key;
    const arr = m.get(b);
    if (arr) arr.push(s);
    else m.set(b, [s]);
  }
  return BUOI_ORDER.filter((k) => m.has(k)).map((k) => ({
    key: k,
    label: BUOI_LABEL[k],
    slots: m.get(k)!,
  }));
}

// Buổi mở sẵn: buổi có liều ĐẾN GIỜ/MUỘN cần bấm; nếu không có thì buổi sắp tới gần nhất.
function computeOpenBuoi(
  initialDoses: DoseEvent[],
  missedAfterMin: number,
): BuoiKey | null {
  const now = new Date();
  const groups = buildGroups(buildSlots(initialDoses));
  let due: BuoiKey | null = null;
  let soon: BuoiKey | null = null;
  for (const g of groups) {
    for (const s of g.slots) {
      const st = slotConfirmState(s.scheduledAt, s.doses, now, missedAfterMin);
      if ((st === "due" || st === "late") && !due) due = g.key;
      else if (st === "early" && !soon) soon = g.key;
    }
  }
  return due ?? soon ?? groups[0]?.key ?? null;
}

function medLine(d: DoseEvent) {
  const m = d.medication;
  return (
    <>
      {m.dose_text}
      {m.appearance ? ` · ${m.appearance}` : ""}
      {m.is_critical ? (
        <>
          {" "}
          <span className={`${styles.badge} ${styles.late}`}>Quan trọng</span>
        </>
      ) : null}
    </>
  );
}

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

function ChevIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{
        transition: "transform .15s ease",
        transform: open ? "rotate(180deg)" : "none",
      }}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

type Pending = {
  ids: string[];
  takenAtISO: string;
  snapshot: DoseEvent[];
  timer: ReturnType<typeof setInterval>;
};

export default function TodayView({
  personName,
  showName,
  canConfirm,
  isFollower,
  myId,
  initialDoses,
  alertAfterMinutes,
  missedAfterMinutes = 120,
  embedded = false,
}: {
  personName: string;
  showName: boolean;
  canConfirm: boolean;
  isFollower: boolean;
  myId: string;
  initialDoses: DoseEvent[];
  /** Phút chưa xác nhận thì báo người theo dõi (cài đặt alert_after_minutes). */
  alertAfterMinutes: number;
  /** Phút quá giờ thì coi là "Bỏ lỡ" (cài đặt missed_after_minutes). */
  missedAfterMinutes?: number;
  /** Khi nhúng trong thẻ người (tab Hôm nay): bỏ thẻ tổng quan + dòng an toàn (đã có ở ngoài). */
  embedded?: boolean;
}) {
  const [doses, setDoses] = useState<DoseEvent[]>(initialDoses);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [names, setNames] = useState<Record<string, string>>({});
  const [panelOpen, setPanelOpen] = useState<Record<string, boolean>>({});
  const [undoLeft, setUndoLeft] = useState<Record<string, number>>({});
  const [openSet, setOpenSet] = useState<Set<BuoiKey>>(() => {
    const k = computeOpenBuoi(initialDoses, missedAfterMinutes);
    return new Set(k ? [k] : []);
  });
  const pendingRef = useRef<Record<string, Pending>>({});
  const router = useRouter();

  // Rời màn (gập thẻ người / đổi tab): ghi nốt các liều đang chờ hoàn tác, best-effort.
  useEffect(() => {
    return () => {
      const pend = pendingRef.current;
      const keys = Object.keys(pend);
      if (!keys.length) return;
      const sb = createClient();
      for (const k of keys) {
        const p = pend[k];
        clearInterval(p.timer);
        void sb.rpc("mr_confirm_doses", {
          p_event_ids: p.ids,
          p_taken_at: p.takenAtISO,
        });
      }
      pendingRef.current = {};
    };
  }, []);

  const now = new Date();
  const nowHHmm = formatTime(now);
  const stateOf = (s: Slot): ConfirmState =>
    slotConfirmState(s.scheduledAt, s.doses, now, missedAfterMinutes);

  const slots = buildSlots(doses);
  const groups = buildGroups(slots);
  const total = doses.length;
  const done = doses.filter((d) => d.status === "taken").length;

  // Gửi xác nhận lên server + đối chiếu trạng thái thật ở nền (A5). snapshot để hoàn lại khi lỗi.
  async function sendConfirm(
    slotKey: string,
    ids: string[],
    takenAtISO: string,
    snapshot: DoseEvent[],
  ) {
    setBusy(slotKey);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("mr_confirm_doses", {
        p_event_ids: ids,
        p_taken_at: takenAtISO,
      });
      if (error) {
        setDoses(snapshot);
        setErrors((e) => ({ ...e, [slotKey]: mapRpcError(error.message) }));
        setBusy(null);
        return;
      }
      setBusy(null);

      const reloaded = await getDosesByIds(supabase, ids);
      const byId = new Map(reloaded.map((d) => [d.id, d]));
      setDoses((prev) => prev.map((d) => byId.get(d.id) ?? d));
      router.refresh();

      const unknown = reloaded
        .map((d) => d.confirmed_by)
        .filter((id): id is string => !!id && id !== myId && !names[id]);
      if (unknown.length) {
        const { data } = await supabase
          .from("mr_profiles")
          .select("id, display_name")
          .in("id", Array.from(new Set(unknown)));
        if (data) {
          setNames((n) => {
            const next = { ...n };
            for (const row of data as { id: string; display_name: string }[])
              next[row.id] = row.display_name;
            return next;
          });
        }
      }
    } catch {
      setDoses(snapshot);
      setErrors((e) => ({
        ...e,
        [slotKey]: "Chưa lưu được. Kiểm tra mạng và thử lại.",
      }));
      setBusy(null);
    }
  }

  function optimisticTake(ids: string[], takenAtISO: string) {
    const idSet = new Set(ids);
    setDoses((prev) =>
      prev.map((d) =>
        idSet.has(d.id)
          ? { ...d, status: "taken", taken_at: takenAtISO, confirmed_by: myId }
          : d,
      ),
    );
  }

  function pendingIds(slot: Slot) {
    return slot.doses.filter((d) => d.status !== "taken").map((d) => d.id);
  }

  // MỘT CHẠM (đến giờ): hiện "đã uống" ngay + mở thanh Hoàn tác 5 giây, hoãn ghi tới khi hết giờ.
  function confirmOneTap(slot: Slot) {
    const ids = pendingIds(slot);
    if (!ids.length) return;
    const takenAtISO = vnTimeTodayToISO(formatTime(new Date()));
    const snapshot = doses;
    setErrors((e) => ({ ...e, [slot.key]: "" }));
    optimisticTake(ids, takenAtISO);
    setUndoLeft((u) => ({ ...u, [slot.key]: UNDO_SECONDS }));
    const timer = setInterval(() => {
      setUndoLeft((u) => {
        const left = (u[slot.key] ?? 0) - 1;
        const rest = { ...u };
        if (left <= 0) {
          clearInterval(timer);
          const p = pendingRef.current[slot.key];
          delete pendingRef.current[slot.key];
          delete rest[slot.key];
          if (p) void sendConfirm(slot.key, p.ids, p.takenAtISO, p.snapshot);
          return rest;
        }
        rest[slot.key] = left;
        return rest;
      });
    }, 1000);
    pendingRef.current[slot.key] = { ids, takenAtISO, snapshot, timer };
  }

  function undoSlot(slotKey: string) {
    const p = pendingRef.current[slotKey];
    if (!p) return;
    clearInterval(p.timer);
    delete pendingRef.current[slotKey];
    setDoses(p.snapshot);
    setUndoLeft((u) => {
      const r = { ...u };
      delete r[slotKey];
      return r;
    });
  }

  // SỚM/MUỘN: đã qua một bước xác nhận có chủ ý -> ghi ngay, không cần hoàn tác.
  function confirmExtra(slot: Slot) {
    const ids = pendingIds(slot);
    if (!ids.length) return;
    const takenAtISO = vnTimeTodayToISO(formatTime(new Date()));
    const snapshot = doses;
    setPanelOpen((p) => ({ ...p, [slot.key]: false }));
    setErrors((e) => ({ ...e, [slot.key]: "" }));
    optimisticTake(ids, takenAtISO);
    void sendConfirm(slot.key, ids, takenAtISO, snapshot);
  }

  function toggleBuoi(k: BuoiKey) {
    setOpenSet((prev) => {
      const n = new Set(prev);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  }

  // ---- các mảnh render dùng lại ----
  // Liều ĐÃ uống: gọn + nhạt (lùi về nền). Bỏ mô tả viên + badge "Quan trọng" (những thứ
  // đó cần LÚC uống, không cần sau khi đã uống). Chỉ còn: ✓ · tên (nhạt) · giờ uống.
  function takenRow(d: DoseEvent) {
    const mine = d.confirmed_by === myId;
    const when = d.taken_at ? formatTime(d.taken_at) : "";
    const who =
      !mine && d.confirmed_by && names[d.confirmed_by]
        ? names[d.confirmed_by]
        : "";
    return (
      <div className={styles.tkRow} key={d.id}>
        <span className={styles.ckSoft} aria-hidden="true">
          <Icon name="check" className={styles.icoPlain} />
        </span>
        <span className={styles.tkName}>
          {d.medication.name}
          {who ? <span className={styles.tkWho}> · {who}</span> : null}
        </span>
        <span className={styles.tkWhen}>{when}</span>
      </div>
    );
  }

  function plainRow(d: DoseEvent, sub?: ReactNode) {
    return (
      <div className={styles.med} key={d.id}>
        <div className={styles.dot} aria-hidden="true" />
        <div className={styles.medBody}>
          <div className={styles.mn}>{d.medication.name}</div>
          <div className={styles.md}>{medLine(d)}</div>
          {sub ? <div className={styles.md}>{sub}</div> : null}
        </div>
      </div>
    );
  }

  function missedRow(d: DoseEvent, slotKey: string) {
    const note = d.medication.missed_dose_note?.trim();
    return (
      <div key={d.id}>
        <div className={styles.med}>
          <div className={styles.missDot} aria-hidden="true">
            !
          </div>
          <div className={styles.medBody}>
            <div className={styles.mn}>{d.medication.name}</div>
            <div className={styles.md}>{medLine(d)}</div>
            <div className={styles.missTag}>Bỏ lỡ · lịch {slotKey}</div>
          </div>
        </div>
        <div className={styles.fgNoteOpen}>
          <b>Nếu quên liều:</b> {note || "Hỏi bác sĩ hoặc dược sĩ."}
        </div>
      </div>
    );
  }

  function renderSlotBody(slot: Slot) {
    const st = stateOf(slot);
    const undoing = undoLeft[slot.key] != null;
    const takenDoses = slot.doses.filter((d) => d.status === "taken");
    const pendDoses = slot.doses.filter((d) => d.status !== "taken");

    // Đang trong thời gian hoàn tác: hiện đã uống + thanh Hoàn tác.
    if (undoing) {
      return (
        <>
          {slot.doses.map((d) => takenRow(d))}
          <div className={styles.undoBar}>
            <span className={styles.undoText}>
              Đã ghi uống. Hoàn tác trong {undoLeft[slot.key]}s.
            </span>
            <button
              className={styles.undoBtn}
              onClick={() => undoSlot(slot.key)}
            >
              <Icon name="undo" className={styles.icoPlain} /> Hoàn tác
            </button>
          </div>
        </>
      );
    }

    // ĐÃ XONG: mọi liều đã uống -> chỉ hiện dòng đã uống, không nút.
    if (st === "done") {
      return <>{slot.doses.map((d) => takenRow(d))}</>;
    }

    // Chỉ xem (follower): không nút.
    if (!canConfirm) {
      return (
        <>
          {takenDoses.map((d) => takenRow(d))}
          {pendDoses.map((d) =>
            st === "missed"
              ? missedRow(d, slot.key)
              : plainRow(d, "Chưa uống"),
          )}
        </>
      );
    }

    // BỎ LỠ: không có nút "đã uống" (chống uống bù). Lời dặn hiện sẵn. Admin sửa ở Lịch sử.
    if (st === "missed") {
      return (
        <>
          {takenDoses.map((d) => takenRow(d))}
          {pendDoses.map((d) => missedRow(d, slot.key))}
        </>
      );
    }

    // ĐẾN GIỜ: một chạm.
    if (st === "due") {
      return (
        <>
          {takenDoses.map((d) => takenRow(d))}
          {pendDoses.map((d) => plainRow(d))}
          {errors[slot.key] ? (
            <div className={styles.errRow} role="alert">
              {errors[slot.key]}
            </div>
          ) : null}
          <button
            className={styles.go}
            onClick={() => confirmOneTap(slot)}
            disabled={busy === slot.key}
          >
            <Icon name="check" /> Xác nhận đã uống
          </button>
        </>
      );
    }

    // SỚM / MUỘN: nút mở bước phụ.
    const early = st === "early";
    const panel = panelOpen[slot.key];
    return (
      <>
        {takenDoses.map((d) => takenRow(d))}
        {pendDoses.map((d) => plainRow(d))}
        {errors[slot.key] ? (
          <div className={styles.errRow} role="alert">
            {errors[slot.key]}
          </div>
        ) : null}
        {panel ? (
          <div className={styles.confirmPanel}>
            <div className={styles.cpTitle}>
              Ghi {early ? "UỐNG SỚM" : "UỐNG MUỘN"}?
            </div>
            <div className={styles.cpBody}>
              {showName ? `${personName} · ` : ""}buổi {BUOI_LABEL[
                buoiInfo(Number(slot.key.slice(0, 2))).key
              ]}{" "}
              · lịch {slot.key}.{" "}
              {early
                ? `Bây giờ mới ${nowHHmm} — còn sớm.`
                : `Bây giờ ${nowHHmm} — đã muộn.`}
              <br />
              Giờ uống sẽ ghi: <b>{nowHHmm}</b>.
            </div>
            <div className={styles.cpActions}>
              <button
                className={styles.cpCancel}
                onClick={() =>
                  setPanelOpen((p) => ({ ...p, [slot.key]: false }))
                }
              >
                Hủy
              </button>
              <button
                className={styles.cpOk}
                onClick={() => confirmExtra(slot)}
                disabled={busy === slot.key}
              >
                <Icon name="check" /> Xác nhận
              </button>
            </div>
          </div>
        ) : (
          <button
            className={styles.goSoft}
            onClick={() => setPanelOpen((p) => ({ ...p, [slot.key]: true }))}
          >
            <Icon name="clock" className={styles.icoPlain} /> Ghi uống{" "}
            {early ? "sớm" : "muộn"}…
          </button>
        )}
      </>
    );
  }

  function groupHeader(g: BuoiGroup, open: boolean) {
    let takenN = 0;
    let pendN = 0;
    let missedN = 0;
    let hasDue = false;
    for (const s of g.slots) {
      const st = stateOf(s);
      if (st === "due" || st === "late") hasDue = true;
      for (const d of s.doses) {
        if (d.status === "taken") takenN++;
        else if (st === "missed") missedN++;
        else pendN++;
      }
    }
    let tagLabel: string;
    let tagCls = "";
    let locked = false;
    if (hasDue) {
      tagLabel = "Đến giờ";
      tagCls = styles.due;
    } else if (missedN > 0) {
      tagLabel = `Bỏ lỡ ${missedN}`;
      tagCls = styles.late;
    } else if (pendN > 0) {
      tagLabel = "Sắp tới";
      tagCls = styles.bSoon;
      locked = true;
    } else {
      tagLabel = "Đã uống";
      tagCls = styles.ok;
    }
    const parts: string[] = [];
    if (takenN) parts.push(`${takenN} đã uống`);
    if (missedN) parts.push(`${missedN} bỏ lỡ`);
    if (pendN) parts.push(hasDue ? `còn ${pendN} loại` : `${pendN} loại chưa tới`);
    const sub = parts.join(" · ") || "—";
    const times = g.slots.map((s) => s.key).join(" · ");

    return (
      <button
        className={styles.bHead}
        onClick={() => toggleBuoi(g.key)}
        aria-expanded={open}
      >
        <span className={`${styles.bIco} ${styles[g.key]}`}>
          <Icon name={BUOI_ICON[g.key]} className={styles.icoPlain} />
        </span>
        <span className={styles.bMeta}>
          <span className={styles.bName}>
            {g.label} <span className={styles.bTime}>{times}</span>
          </span>
          <span className={styles.bSub}>{sub}</span>
        </span>
        <span className={`${styles.badge} ${tagCls}`}>{tagLabel}</span>
        {locked ? (
          <span className={styles.lock}>
            <LockIcon />
          </span>
        ) : null}
        <span className={styles.bChev}>
          <ChevIcon open={open} />
        </span>
      </button>
    );
  }

  if (!total) {
    return (
      <>
        {isFollower ? (
          <div className={styles.ro}>
            Chế độ chỉ xem. Bạn được báo khi {personName} quá {alertAfterMinutes}{" "}
            phút chưa xác nhận.
          </div>
        ) : null}
        <p className={styles.note}>Hôm nay không có lịch uống thuốc.</p>
      </>
    );
  }

  const pct = total ? Math.round((done / total) * 100) : 0;
  const lead =
    done === total
      ? "Xong hết hôm nay"
      : `Còn ${total - done} loại chưa xác nhận`;

  return (
    <>
      {isFollower ? (
        <div className={styles.ro}>
          Chế độ chỉ xem. Bạn được báo khi {personName} quá {alertAfterMinutes}{" "}
          phút chưa xác nhận.
        </div>
      ) : null}

      {!embedded ? (
        <div className={styles.sum}>
          <div className={styles.big}>
            {done}/{total}
          </div>
          <div className={styles.sumBody}>
            <div className={styles.sumLead}>
              {showName ? `${personName}: ${lead}` : lead}
            </div>
            <div className={styles.bar}>
              <span className={styles.barFill} style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>
      ) : null}

      {groups.map((g) => {
        const open = openSet.has(g.key);
        // Buổi có liều đến giờ/trễ → nhấn mạnh (nền đầu buổi + dải màu), chỉ để NHÌN,
        // không đổi gì về luồng xác nhận.
        const hasDue = g.slots.some((s) => {
          const st = stateOf(s);
          return st === "due" || st === "late";
        });
        return (
          <section
            key={g.key}
            className={`${styles.bGroup} ${BUOI_GROUP_CLS[g.key]}${
              hasDue ? ` ${styles.bGroupDue}` : ""
            }`}
          >
            <span className={styles.bBar} aria-hidden="true" />
            {groupHeader(g, open)}
            {open ? (
              <div className={styles.bBody}>
                {g.slots.map((slot) => (
                  <div key={slot.key} className={styles.bSlot}>
                    {renderSlotBody(slot)}
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        );
      })}

      {!embedded ? (
        <p className={styles.clinNote}>
          App chỉ nhắc và ghi lại. App không thay lời dặn của bác sĩ hoặc dược
          sĩ.
        </p>
      ) : null}
    </>
  );
}
