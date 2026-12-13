"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { getDosesByIds } from "@/lib/data/doses";
import { formatTime } from "@/lib/format";
import { vnTimeTodayToISO } from "@/lib/time";
import { buoiInfo, type BuoiKey } from "@/lib/doseStatus";
import type { DoseEvent } from "@/lib/types";
import TimePicker from "./TimePicker";
import Icon from "./Icon";
import styles from "./ui.module.css";

type Slot = { key: string; scheduledAt: string; doses: DoseEvent[] };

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

// Biểu tượng theo buổi (mặt trời mọc / mặt trời / hoàng hôn / mặt trăng).
const BUOI_ICON: Record<BuoiKey, string> = {
  sang: "sunrise",
  trua: "sun",
  chieu: "sunset",
  toi: "moon",
};

export default function TodayView({
  personName,
  showName,
  canConfirm,
  isFollower,
  myId,
  initialDoses,
  alertAfterMinutes,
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
  /** Khi nhúng trong thẻ người (tab Hôm nay): bỏ thẻ tổng quan + dòng an toàn (đã có ở ngoài). */
  embedded?: boolean;
}) {
  const [doses, setDoses] = useState<DoseEvent[]>(initialDoses);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [times, setTimes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [names, setNames] = useState<Record<string, string>>({});
  const router = useRouter();

  const defaultTime = useMemo(() => formatTime(new Date()), []);
  const isChecked = (id: string) => checked[id] ?? true;

  const slots = useMemo<Slot[]>(() => {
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
  }, [doses]);

  const isDone = (s: Slot) => s.doses.every((d) => d.status === "taken");
  // "Đến giờ" chỉ khi giờ của khung ĐÃ tới (scheduled ≤ hiện tại) và chưa xác nhận.
  // Khung chưa tới giờ là "Sắp tới", không tô viền cam — tránh báo nhầm "Đến giờ"
  // cho liều buổi tối khi mới sáng. So theo mốc thời gian thật (epoch), không theo chuỗi.
  const nowMs = Date.now();
  const dueKey =
    slots.find(
      (s) => !isDone(s) && new Date(s.scheduledAt).getTime() <= nowMs,
    )?.key ?? null;

  const total = doses.length;
  const done = doses.filter((d) => d.status === "taken").length;

  const confirmSlot = useCallback(
    async (slot: Slot) => {
      const ids = slot.doses
        .filter((d) => d.status !== "taken" && isChecked(d.id))
        .map((d) => d.id);
      if (!ids.length) return;
      const hhmm = times[slot.key] ?? defaultTime;
      const takenAt = vnTimeTodayToISO(hhmm);
      const idSet = new Set(ids);

      // LẠC QUAN: đánh dấu "đã uống" NGAY để UI phản hồi tức thì (tích xanh hiện liền,
      // không còn đứng chờ "Đang lưu…" suốt mấy lượt gọi server). Nếu lỗi thì hoàn lại.
      const snapshot = doses;
      setErrors((e) => ({ ...e, [slot.key]: "" }));
      setDoses((prev) =>
        prev.map((d) =>
          idSet.has(d.id)
            ? { ...d, status: "taken", taken_at: takenAt, confirmed_by: myId }
            : d,
        ),
      );
      setBusy(slot.key);

      try {
        const supabase = createClient();
        const { error } = await supabase.rpc("mr_confirm_doses", {
          p_event_ids: ids,
          p_taken_at: takenAt,
        });
        if (error) {
          setDoses(snapshot); // hoàn lại trạng thái trước khi bấm
          setErrors((e) => ({ ...e, [slot.key]: mapRpcError(error.message) }));
          setBusy(null);
          return;
        }
        setBusy(null);

        // Đối chiếu trạng thái thật ở NỀN (không chặn UI): xử lý A5 — có thể đã được
        // xác nhận nơi khác bởi người khác. Chạy sau khi đã hiện "đã uống".
        const reloaded = await getDosesByIds(supabase, ids);
        const byId = new Map(reloaded.map((d) => [d.id, d]));
        setDoses((prev) => prev.map((d) => byId.get(d.id) ?? d));
        // Làm mới bộ đệm trang (staleTimes): quay lại Hôm nay trong 30s vẫn thấy đã xác nhận.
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
        setDoses(snapshot); // mất mạng giữa chừng: hoàn lại, không báo thành công giả
        setErrors((e) => ({
          ...e,
          [slot.key]: "Chưa lưu được. Kiểm tra mạng và thử lại.",
        }));
        setBusy(null);
      }
    },
    [checked, times, defaultTime, myId, names, router, doses],
  );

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

      {slots.map((slot) => {
        const dn = isDone(slot);
        const isDue = slot.key === dueKey;
        const hour = Number(slot.key.slice(0, 2));
        const buoi = buoiInfo(hour);
        const badge = dn ? (
          <span className={`${styles.badge} ${styles.ok}`}>Đã xác nhận</span>
        ) : isDue ? (
          <span className={`${styles.badge} ${styles.due}`}>Đến giờ</span>
        ) : (
          <span className={styles.badge}>Sắp tới</span>
        );
        const count = slot.doses.filter(
          (d) => d.status !== "taken" && isChecked(d.id),
        ).length;

        return (
          <section
            key={slot.key}
            className={
              isDue && !dn ? `${styles.slot} ${styles.slotDue}` : styles.slot
            }
          >
            <div className={styles.sh}>
              <div>
                <div className={styles.st}>{slot.key}</div>
                <div className={`${styles.sl} ${styles[buoi.key]}`}>
                  <Icon name={BUOI_ICON[buoi.key]} className={styles.icoPlain} />
                  {buoi.label}
                </div>
              </div>
              {badge}
            </div>

            {slot.doses.map((d) => {
              if (d.status === "taken") {
                const mine = d.confirmed_by === myId;
                const when = d.taken_at ? formatTime(d.taken_at) : "";
                const who =
                  !mine && d.confirmed_by && names[d.confirmed_by]
                    ? ` bởi ${names[d.confirmed_by]}`
                    : "";
                return (
                  <div className={styles.med} key={d.id}>
                    <div
                      className={styles.check}
                      aria-hidden="true"
                      style={{ textAlign: "center", color: "var(--acc)" }}
                    >
                      <Icon name="check" className={styles.icoPlain} />
                    </div>
                    <div className={styles.medBody}>
                      <div className={styles.mn}>{d.medication.name}</div>
                      <div className={styles.md}>{medLine(d)}</div>
                      <div className={mine ? styles.tk : styles.confirmed}>
                        {mine
                          ? `Uống lúc ${when}`
                          : `Đã xác nhận lúc ${when}${who}`}
                      </div>
                    </div>
                  </div>
                );
              }
              if (!canConfirm) {
                return (
                  <div className={styles.med} key={d.id}>
                    <div className={styles.medBody}>
                      <div className={styles.mn}>{d.medication.name}</div>
                      <div className={styles.md}>{medLine(d)}</div>
                      <div className={styles.md}>Chưa uống</div>
                    </div>
                  </div>
                );
              }
              return (
                <div key={d.id}>
                  <div className={styles.med}>
                    <input
                      type="checkbox"
                      className={styles.check}
                      id={`c_${d.id}`}
                      checked={isChecked(d.id)}
                      onChange={(e) =>
                        setChecked((c) => ({ ...c, [d.id]: e.target.checked }))
                      }
                    />
                    <label htmlFor={`c_${d.id}`} className={styles.medBody}>
                      <span className={styles.mn}>{d.medication.name}</span>
                      <br />
                      <span className={styles.md}>{medLine(d)}</span>
                    </label>
                  </div>
                  <details className={styles.fg}>
                    <summary className={styles.fgSummary}>Nếu quên liều</summary>
                    <div className={styles.fgNote}>
                      {d.medication.missed_dose_note?.trim() ||
                        "Hỏi bác sĩ hoặc dược sĩ."}
                    </div>
                  </details>
                </div>
              );
            })}

            {!dn && canConfirm ? (
              <>
                <div className={styles.trow}>
                  <span className={styles.trowLabel}>Giờ uống</span>
                  <TimePicker
                    value={times[slot.key] ?? defaultTime}
                    onChange={(v) => setTimes((t) => ({ ...t, [slot.key]: v }))}
                  />
                </div>
                {errors[slot.key] ? (
                  <div className={styles.errRow} role="alert">
                    {errors[slot.key]}
                  </div>
                ) : null}
                <button
                  className={styles.go}
                  onClick={() => confirmSlot(slot)}
                  disabled={busy === slot.key || count === 0}
                >
                  <Icon name="check" />
                  {busy === slot.key
                    ? "Đang lưu…"
                    : `Xác nhận đã uống${count ? ` (${count})` : ""}`}
                </button>
              </>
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
