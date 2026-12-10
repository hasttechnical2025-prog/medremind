"use client";

import { useActionState, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDate } from "@/lib/format";
import {
  schedulePreview,
  daysText,
  addDaysISO,
  timeToHHmm,
  type Duration,
} from "@/lib/schedule";
import { vnToday } from "@/lib/time";
import type { Medication, Prescription } from "@/lib/types";
import { saveMed, stopMed, deleteMed, type FormState } from "./actions";
import DangerAction from "./DangerAction";
import styles from "../ui.module.css";

const DOW = [
  { d: 1, label: "T2" },
  { d: 2, label: "T3" },
  { d: 3, label: "T4" },
  { d: 4, label: "T5" },
  { d: 5, label: "T6" },
  { d: 6, label: "T7" },
  { d: 7, label: "CN" },
];

const INSTR_CHIPS = [
  { v: "", label: "—" },
  { v: "before_meal", label: "Trước ăn" },
  { v: "after_meal", label: "Sau ăn" },
  { v: "with_meal", label: "Cùng bữa" },
  { v: "empty_stomach", label: "Lúc đói" },
];

type DurKey = "long" | "3" | "5" | "7" | "10" | "14" | "custom" | "until";

function durKeyFromMed(med: Medication | null): { key: DurKey; n: string; end: string } {
  if (!med || med.end_date === null) return { key: "long", n: "", end: "" };
  // n = (end - start) + 1
  const start = new Date(`${med.start_date}T12:00:00Z`).getTime();
  const end = new Date(`${med.end_date}T12:00:00Z`).getTime();
  const n = Math.round((end - start) / 86400000) + 1;
  const key = (["3", "5", "7", "10", "14"] as const).find((k) => Number(k) === n);
  if (key) return { key, n: "", end: med.end_date };
  return { key: "custom", n: String(n), end: med.end_date };
}

function toDuration(key: DurKey, n: string, end: string): Duration {
  if (key === "long") return { kind: "long" };
  if (key === "until") return { kind: "until", endDate: end };
  if (key === "custom") return { kind: "days", n: Number(n) || 1 };
  return { kind: "days", n: Number(key) };
}

export default function MedForm({
  personId,
  personName,
  med,
  prescriptions,
  defaultRxId,
  canHardDelete,
}: {
  personId: string;
  personName?: string;
  med: Medication | null;
  prescriptions: Prescription[];
  defaultRxId?: string;
  canHardDelete?: boolean;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<FormState, FormData>(saveMed, {
    error: null,
  });

  const initDur = durKeyFromMed(med);
  const [durKey, setDurKey] = useState<DurKey>(initDur.key);
  const [durN, setDurN] = useState(initDur.n);
  const [durEnd, setDurEnd] = useState(initDur.end);
  const [startDate, setStartDate] = useState(med?.start_date ?? vnToday().iso);
  const [times, setTimes] = useState<string[]>(
    med?.schedules?.filter((s) => s.active).map((s) => timeToHHmm(s.time_of_day)).sort() ?? [],
  );
  const [newTime, setNewTime] = useState("08:00");
  const initDays = med?.schedules?.[0]?.days_of_week ?? [1, 2, 3, 4, 5, 6, 7];
  const [everyDay, setEveryDay] = useState(initDays.length >= 7);
  const [days, setDays] = useState<number[]>(initDays);
  const [critical, setCritical] = useState(med?.is_critical ?? false);
  const [instr, setInstr] = useState<string>(med?.instructions ?? "");
  const [rxId, setRxId] = useState<string>(med?.prescription_id ?? defaultRxId ?? "");

  const effectiveDays = everyDay ? [1, 2, 3, 4, 5, 6, 7] : days;
  const dur = toDuration(durKey, durN, durEnd);

  const preview = useMemo(
    () =>
      schedulePreview({
        startDate,
        dur: toDuration(durKey, durN, durEnd),
        times,
        days: effectiveDays,
        now: new Date(),
      }),
    [startDate, durKey, durN, durEnd, times, effectiveDays],
  );

  const isToday = startDate === vnToday().iso;
  const partialToday =
    isToday && preview.remainingToday != null && preview.remainingToday < times.length;

  function addTime() {
    if (newTime && !times.includes(newTime)) setTimes([...times, newTime].sort());
  }
  function toggleDay(d: number) {
    setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort((a, b) => a - b)));
  }

  return (
    <>
    {personName ? (
      <p className={styles.forPerson}>
        {med ? "Sửa thuốc cho" : "Thêm thuốc cho"} <strong>{personName}</strong>
      </p>
    ) : null}
    <form action={formAction} className={styles.form}>
      {med ? <input type="hidden" name="id" value={med.id} /> : null}
      <input type="hidden" name="person_id" value={personId} />
      <input type="hidden" name="instructions" value={instr} />
      <input type="hidden" name="dur_kind" value={dur.kind} />
      {dur.kind === "days" ? <input type="hidden" name="dur_n" value={dur.n} /> : null}
      {dur.kind === "until" ? <input type="hidden" name="dur_end" value={dur.endDate} /> : null}
      {times.map((t) => (
        <input key={t} type="hidden" name="times" value={t} />
      ))}
      {effectiveDays.map((d) => (
        <input key={d} type="hidden" name="days" value={d} />
      ))}

      <label className={styles.field}>
        <span className={styles.flabel}>Tên thuốc</span>
        <input className={styles.inp} name="name" defaultValue={med?.name ?? ""} required />
      </label>

      <div className={styles.field2}>
        <label className={styles.field}>
          <span className={styles.flabel}>Liều mỗi lần</span>
          <input className={styles.inp} name="dose_text" defaultValue={med?.dose_text ?? "1 viên"} />
        </label>
        <label className={styles.field}>
          <span className={styles.flabel}>Trừ kho mỗi lần</span>
          <input
            className={styles.inp}
            name="dose_qty"
            inputMode="decimal"
            defaultValue={med ? String(med.dose_qty) : "1"}
          />
        </label>
      </div>

      <div className={styles.field}>
        <span className={styles.flabel}>Cách dùng</span>
        <div className={styles.chips}>
          {INSTR_CHIPS.map((c) => (
            <button
              type="button"
              key={c.v}
              className={instr === c.v ? `${styles.pill} ${styles.pillOn}` : styles.pill}
              onClick={() => setInstr(c.v)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.field}>
        <span className={styles.flabel}>Giờ nhắc</span>
        <div className={styles.chips}>
          {times.map((t) => (
            <span key={t} className={`${styles.pill} ${styles.pillOn}`}>
              {t}
              <button
                type="button"
                className={styles.pillX}
                aria-label={`Bỏ giờ ${t}`}
                onClick={() => setTimes(times.filter((x) => x !== t))}
              >
                ×
              </button>
            </span>
          ))}
        </div>
        <div className={styles.inline}>
          <input
            className={styles.inp}
            type="time"
            value={newTime}
            onChange={(e) => setNewTime(e.target.value)}
          />
          <button type="button" className={styles.sec} onClick={addTime}>
            + Thêm giờ
          </button>
        </div>
      </div>

      <div className={styles.field}>
        <span className={styles.flabel}>Lặp lại</span>
        <div className={styles.chips}>
          <button
            type="button"
            className={everyDay ? `${styles.pill} ${styles.pillOn}` : styles.pill}
            onClick={() => setEveryDay(true)}
          >
            Mỗi ngày
          </button>
          <button
            type="button"
            className={!everyDay ? `${styles.pill} ${styles.pillOn}` : styles.pill}
            onClick={() => setEveryDay(false)}
          >
            Chọn thứ
          </button>
        </div>
        {!everyDay ? (
          <div className={styles.chips}>
            {DOW.map((x) => (
              <button
                type="button"
                key={x.d}
                className={days.includes(x.d) ? `${styles.pill} ${styles.pillOn}` : styles.pill}
                onClick={() => toggleDay(x.d)}
              >
                {x.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <label className={styles.field}>
        <span className={styles.flabel}>Bắt đầu</span>
        <input
          className={styles.inp}
          type="date"
          name="start_date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
      </label>

      <div className={styles.field}>
        <span className={styles.flabel}>Thời gian dùng</span>
        <div className={styles.chips}>
          {(
            [
              ["long", "Dùng lâu dài"],
              ["3", "3 ngày"],
              ["5", "5 ngày"],
              ["7", "7 ngày"],
              ["10", "10 ngày"],
              ["14", "14 ngày"],
              ["custom", "Số ngày khác"],
              ["until", "Chọn ngày kết thúc"],
            ] as [DurKey, string][]
          ).map(([k, label]) => (
            <button
              type="button"
              key={k}
              className={durKey === k ? `${styles.pill} ${styles.pillOn}` : styles.pill}
              onClick={() => setDurKey(k)}
            >
              {label}
            </button>
          ))}
        </div>
        {durKey === "custom" ? (
          <input
            className={styles.inp}
            type="number"
            min={1}
            placeholder="Số ngày"
            value={durN}
            onChange={(e) => setDurN(e.target.value)}
          />
        ) : null}
        {durKey === "until" ? (
          <input
            className={styles.inp}
            type="date"
            value={durEnd}
            min={startDate}
            onChange={(e) => setDurEnd(e.target.value)}
          />
        ) : null}
      </div>

      {times.length > 0 ? (
        <div className={styles.preview}>
          {preview.endDate === null ? (
            <p>
              Uống {preview.kPerDay} lần mỗi ngày
              {everyDay ? "" : ` ${daysText(effectiveDays)}`}, dùng lâu dài từ{" "}
              {formatDate(startDate)}.
            </p>
          ) : (
            <p>
              Uống {preview.kPerDay} lần mỗi ngày
              {everyDay ? "" : ` ${daysText(effectiveDays)}`}, từ {formatDate(startDate)} đến{" "}
              {formatDate(preview.endDate)}, tổng {preview.count} lần.
            </p>
          )}
          {partialToday ? (
            <p className={styles.previewWarn}>
              Hôm nay chỉ còn {preview.remainingToday} lần (các giờ đã qua không tính).
              <button
                type="button"
                className={styles.linkBtn}
                onClick={() => setStartDate(addDaysISO(vnToday().iso, 1))}
              >
                Bắt đầu từ ngày mai
              </button>
            </p>
          ) : null}
        </div>
      ) : null}

      <details className={styles.safety}>
        <summary>Thông tin an toàn & nâng cao</summary>

        {prescriptions.length > 0 ? (
          <label className={styles.field}>
            <span className={styles.flabel}>Thuộc đơn nào</span>
            <select
              className={styles.inp}
              name="prescription_id"
              value={rxId}
              onChange={(e) => setRxId(e.target.value)}
            >
              <option value="">Không thuộc đơn</option>
              {prescriptions.map((rx) => (
                <option key={rx.id} value={rx.id}>
                  {rx.title}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <input type="hidden" name="prescription_id" value={rxId} />
        )}

        <label className={styles.field}>
          <span className={styles.flabel}>Mô tả viên thuốc</span>
          <input
            className={styles.inp}
            name="appearance"
            placeholder="viên tròn trắng, vỉ xanh"
            defaultValue={med?.appearance ?? ""}
          />
        </label>

        <label className={styles.field}>
          <span className={styles.flabel}>Nếu quên liều</span>
          <textarea
            className={styles.inp}
            name="missed_dose_note"
            rows={2}
            placeholder="Chép theo lời dặn của bác sĩ hoặc dược sĩ"
            defaultValue={med?.missed_dose_note ?? ""}
          />
        </label>

        <label className={styles.toggleRow}>
          <input
            type="checkbox"
            name="is_critical"
            checked={critical}
            onChange={(e) => setCritical(e.target.checked)}
          />
          <span>
            <strong>Thuốc quan trọng</strong>
            <br />
            <span className={styles.md}>
              Quên liều này có thể nguy hiểm. Người theo dõi sẽ được báo sớm hơn.
            </span>
          </span>
        </label>

        <div className={styles.field2}>
          <label className={styles.field}>
            <span className={styles.flabel}>Số viên còn lại</span>
            <input
              className={styles.inp}
              name="stock_qty"
              inputMode="decimal"
              placeholder="(không bắt buộc)"
              defaultValue={med?.stock_qty != null ? String(med.stock_qty) : ""}
            />
          </label>
        </div>

        <label className={styles.field}>
          <span className={styles.flabel}>Ghi chú</span>
          <textarea
            className={styles.inp}
            name="notes"
            rows={2}
            placeholder="Không ghi tên bệnh"
            defaultValue={med?.notes ?? ""}
          />
        </label>
      </details>

      {state.error ? <p className={styles.errRow}>{state.error}</p> : null}

      <button type="submit" className={styles.go} disabled={pending}>
        {pending ? "Đang lưu…" : "Lưu và bật nhắc"}
      </button>

      <button
        type="button"
        className={`${styles.sec} ${styles.block}`}
        onClick={() => router.push(`/meds?p=${personId}`)}
      >
        Hủy
      </button>
    </form>

    {med ? (
      <form action={stopMed} className={styles.stopForm}>
        <input type="hidden" name="id" value={med.id} />
        <input type="hidden" name="person_id" value={personId} />
        <button type="submit" className={`${styles.sec} ${styles.secDng} ${styles.block}`}>
          Ngừng thuốc này
        </button>
      </form>
    ) : null}

    {med && canHardDelete ? (
      <DangerAction
        action={deleteMed}
        fields={{ id: med.id, person_id: personId }}
        trigger="Xóa hẳn thuốc này"
        message="Thuốc này chưa có lần uống nào. Xóa hẳn sẽ gỡ bỏ thuốc và lịch nhắc khỏi hệ thống. Không thể hoàn tác. Nếu muốn giữ lịch sử, hãy chọn “Ngừng thuốc”."
        confirmLabel="Xóa hẳn"
      />
    ) : null}
    </>
  );
}
