"use client";

import { useActionState, useMemo, useState } from "react";
import { formatDate, formatNumber } from "@/lib/format";
import { buildRxHref } from "@/lib/nav";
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
import MedNameInput from "./MedNameInput";
import Sheet from "../Sheet";
import DatePicker from "../DatePicker";
import Icon from "../Icon";
import {
  Button,
  InsetGroup,
  InsetRow,
  MultiTimeSheet,
  StickyFooter,
  Switch,
} from "../ui";
import s from "./meds.module.css";

const DOW = [
  { d: 1, label: "T2" },
  { d: 2, label: "T3" },
  { d: 3, label: "T4" },
  { d: 4, label: "T5" },
  { d: 5, label: "T6" },
  { d: 6, label: "T7" },
  { d: 7, label: "CN" },
];

const INSTR_OPTS = [
  { v: "", label: "Không ghi" },
  { v: "before_meal", label: "Trước ăn" },
  { v: "after_meal", label: "Sau ăn" },
  { v: "with_meal", label: "Cùng bữa" },
  { v: "empty_stomach", label: "Lúc đói" },
];

type DurKey =
  | "long"
  | "until_empty"
  | "3"
  | "5"
  | "7"
  | "10"
  | "14"
  | "custom"
  | "until";

const QUICK_DAYS = ["3", "5", "7", "10", "14"] as const;

function durKeyFromMed(med: Medication | null): {
  key: DurKey;
  n: string;
  end: string;
} {
  if (!med) return { key: "long", n: "", end: "" };
  if (med.end_date === null) {
    return { key: med.until_empty ? "until_empty" : "long", n: "", end: "" };
  }
  const start = new Date(`${med.start_date}T12:00:00Z`).getTime();
  const end = new Date(`${med.end_date}T12:00:00Z`).getTime();
  const n = Math.round((end - start) / 86400000) + 1;
  const key = QUICK_DAYS.find((k) => Number(k) === n);
  if (key) return { key, n: "", end: med.end_date };
  return { key: "custom", n: String(Math.max(1, n)), end: med.end_date };
}

function toDuration(key: DurKey, n: string, end: string): Duration {
  if (key === "long" || key === "until_empty") return { kind: "long" };
  if (key === "until") return { kind: "until", endDate: end };
  if (key === "custom") {
    const parsed = Math.floor(Number(n));
    return { kind: "days", n: Number.isFinite(parsed) && parsed > 0 ? parsed : 1 };
  }
  return { kind: "days", n: Number(key) };
}

function PickerChev() {
  return (
    <svg
      className={s.pickerArw}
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

function CheckMark() {
  return (
    <span style={{ color: "var(--acc)", display: "inline-flex" }} aria-hidden="true">
      <Icon name="check" />
    </span>
  );
}

export default function MedForm({
  personId,
  personName,
  med,
  prescriptions,
  defaultRxId,
  returnTo,
  canHardDelete,
  knownMedNames = [],
}: {
  personId: string;
  personName?: string;
  med: Medication | null;
  prescriptions: Prescription[];
  defaultRxId?: string;
  returnTo?: string;
  canHardDelete?: boolean;
  knownMedNames?: string[];
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    saveMed,
    { error: null },
  );

  const [name, setName] = useState(med?.name ?? "");
  const [unit, setUnit] = useState(med?.unit ?? "viên");
  const [appearance, setAppearance] = useState(med?.appearance ?? "");
  const initDur = durKeyFromMed(med);
  const [durKey, setDurKey] = useState<DurKey>(initDur.key);
  const [durN, setDurN] = useState(initDur.n);
  const [durEnd, setDurEnd] = useState(initDur.end);
  const [startDate, setStartDate] = useState(med?.start_date ?? vnToday().iso);
  const [times, setTimes] = useState<string[]>(
    med?.schedules
      ?.filter((sc) => sc.active)
      .map((sc) => timeToHHmm(sc.time_of_day))
      .sort() ?? [],
  );
  const [instr, setInstr] = useState<string>(med?.instructions ?? "");
  const initDays =
    med?.schedules?.find((sc) => sc.active)?.days_of_week ??
    med?.schedules?.[0]?.days_of_week ??
    [1, 2, 3, 4, 5, 6, 7];
  const [everyDay, setEveryDay] = useState(new Set(initDays).size >= 7);
  const [days, setDays] = useState<number[]>(initDays);
  const [asNeeded, setAsNeeded] = useState(med?.as_needed ?? false);
  const [maxPerDay, setMaxPerDay] = useState(
    med?.max_per_day != null ? String(med.max_per_day) : "",
  );
  const [minInterval, setMinInterval] = useState(
    med?.min_interval_minutes != null ? String(med.min_interval_minutes) : "",
  );
  const [critical, setCritical] = useState(med?.is_critical ?? false);
  const [rxId, setRxId] = useState<string>(
    med?.prescription_id ?? defaultRxId ?? "",
  );

  // Các Bottom Sheet chọn giá trị (không dùng <select> thô).
  const [timeOpen, setTimeOpen] = useState(false);
  const [instrOpen, setInstrOpen] = useState(false);
  const [repOpen, setRepOpen] = useState(false);
  const [durOpen, setDurOpen] = useState(false);
  const [durErr, setDurErr] = useState<string | null>(null);
  const [rxOpen, setRxOpen] = useState(false);

  const todayISO = vnToday().iso;
  const isEveryDay = everyDay || new Set(days).size >= 7;
  const effectiveDays = isEveryDay ? [1, 2, 3, 4, 5, 6, 7] : days;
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

  const isToday = startDate === todayISO;
  const partialToday =
    isToday &&
    preview.remainingToday != null &&
    preview.remainingToday < times.length;
  const endBeforeStart =
    preview.endDate != null && preview.endDate < startDate;
  const endInPast =
    preview.endDate != null && !endBeforeStart && preview.endDate < todayISO;

  function toggleDay(d: number) {
    setDays((cur) =>
      cur.includes(d)
        ? cur.filter((x) => x !== d)
        : [...cur, d].sort((a, b) => a - b),
    );
  }

  const instrLabel =
    INSTR_OPTS.find((o) => o.v === instr)?.label ?? "Không ghi";
  const repSummary = isEveryDay
    ? "Mỗi ngày"
    : days.length === 0
      ? "Chưa chọn"
      : days.map((d) => DOW.find((x) => x.d === d)?.label).join(", ");
  const durSummary =
    durKey === "long"
      ? "Dùng lâu dài"
      : durKey === "until_empty"
        ? "Đến khi hết"
        : durKey === "custom"
          ? durN && Number(durN) > 0
            ? `${formatNumber(Number(durN))} ngày`
            : "Số ngày…"
          : durKey === "until"
            ? durEnd
              ? `Đến ${formatDate(durEnd)}`
              : "Chọn ngày…"
            : `${durKey} ngày`;
  const rxLabel =
    prescriptions.find((r) => r.id === rxId)?.title ?? "Không thuộc đơn";
  const cancelHref =
    returnTo ?? (rxId ? buildRxHref(rxId, personId) : `/meds?p=${personId}`);

  return (
    <div className={s.stack}>
      {personName ? (
        <p className={s.forPerson}>
          {med ? "Sửa thuốc cho" : "Thêm thuốc cho"} <strong>{personName}</strong>
        </p>
      ) : null}

      <form id="med-form" action={formAction} className={s.stack}>
        {med ? <input type="hidden" name="id" value={med.id} /> : null}
        <input type="hidden" name="person_id" value={personId} />
        <input type="hidden" name="return_to" value={cancelHref} />
        <input type="hidden" name="start_date" value={startDate} />
        <input type="hidden" name="instructions" value={instr} />
        <input type="hidden" name="prescription_id" value={rxId} />
        <input type="hidden" name="as_needed" value={asNeeded ? "1" : "0"} />
        <input type="hidden" name="max_per_day" value={asNeeded ? maxPerDay : ""} />
        <input type="hidden" name="min_interval_minutes" value={minInterval} />
        {critical ? <input type="hidden" name="is_critical" value="on" /> : null}
        <input
          type="hidden"
          name="dur_kind"
          value={durKey === "until_empty" ? "until_empty" : dur.kind}
        />
        {dur.kind === "days" ? (
          <input
            type="hidden"
            name="dur_n"
            value={durKey === "custom" ? durN.trim() : durKey}
          />
        ) : null}
        {dur.kind === "until" ? (
          <input type="hidden" name="dur_end" value={durEnd} />
        ) : null}
        {times.map((t) => (
          <input key={t} type="hidden" name="times" value={t} />
        ))}
        {effectiveDays.map((d) => (
          <input key={d} type="hidden" name="days" value={d} />
        ))}

        <div className={s.formCard}>
          <div className={s.field}>
            <span className={s.fieldLabel}>Kiểu dùng thuốc</span>
            <div className={s.modeSeg} role="tablist" aria-label="Kiểu dùng thuốc">
              <button
                type="button"
                role="tab"
                aria-selected={!asNeeded}
                className={!asNeeded ? `${s.modeBtn} ${s.modeBtnOn}` : s.modeBtn}
                onClick={() => setAsNeeded(false)}
              >
                Theo lịch cố định
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={asNeeded}
                className={asNeeded ? `${s.modeBtn} ${s.modeBtnOn}` : s.modeBtn}
                onClick={() => setAsNeeded(true)}
              >
                Dùng khi cần
              </button>
            </div>
          </div>

          <div className={s.field}>
            <span className={s.fieldLabel}>Tên thuốc</span>
            <MedNameInput
              value={name}
              onChange={setName}
              knownNames={knownMedNames}
              onScanFill={(scanned) => {
                if (scanned.appearance && !appearance.trim()) {
                  setAppearance(scanned.appearance);
                }
                if (scanned.unit && (!unit.trim() || unit.trim() === "viên")) {
                  setUnit(scanned.unit);
                }
              }}
            />
          </div>

          <div className={s.field2}>
            <label className={s.field}>
              <span className={s.fieldLabel}>Liều mỗi lần</span>
              <input
                className={s.inp}
                name="dose_text"
                defaultValue={med?.dose_text ?? "1 viên"}
              />
            </label>
            <div className={s.field}>
              <span className={s.fieldLabel}>Cách dùng</span>
              <button
                type="button"
                className={s.pickerBtn}
                onClick={() => setInstrOpen(true)}
              >
                <span className={s.pickerVal}>{instrLabel}</span>
                <PickerChev />
              </button>
            </div>
          </div>

          {asNeeded ? (
            <>
              <div className={s.field2}>
                <label className={s.field}>
                  <span className={s.fieldLabel}>Tối đa lần/ngày</span>
                  <input
                    className={s.inp}
                    inputMode="numeric"
                    placeholder="Không giới hạn"
                    value={maxPerDay}
                    onChange={(e) => setMaxPerDay(e.target.value)}
                  />
                </label>
                <label className={s.field}>
                  <span className={s.fieldLabel}>Cách ít nhất (phút)</span>
                  <input
                    className={s.inp}
                    inputMode="numeric"
                    placeholder="vd: 240 (4 giờ)"
                    value={minInterval}
                    onChange={(e) => setMinInterval(e.target.value)}
                  />
                </label>
              </div>
              <p className={s.fieldHint}>
                Thuốc dùng khi cần không sinh giờ nhắc cố định. Mốc trên do quản trị nhập theo
                lời dặn bác sĩ/dược sĩ để app chặn ghi quá liều — app không tự tính liều.
              </p>
              <div className={s.field}>
                <span className={s.fieldLabel}>Ngày bắt đầu</span>
                <DatePicker
                  value={startDate}
                  onChange={setStartDate}
                  title="Chọn ngày bắt đầu"
                />
              </div>
            </>
          ) : (
            <>
              <div className={s.field2}>
                <div className={s.field}>
                  <span className={s.fieldLabel}>Giờ uống</span>
                  <button
                    type="button"
                    className={s.timeField}
                    onClick={() => setTimeOpen(true)}
                    aria-label={
                      times.length
                        ? `Sửa giờ uống: ${times.join(", ")}`
                        : "Chọn giờ uống"
                    }
                  >
                    <span className={s.timeFieldVal}>
                      {times.length ? (
                        <>
                          <span className={s.timePill}>{times[0]}</span>
                          {times.length > 1 ? (
                            <span className={s.timeMore}>+{times.length - 1}</span>
                          ) : null}
                        </>
                      ) : (
                        <span className={s.timePlaceholder}>Chọn giờ</span>
                      )}
                    </span>
                    <PickerChev />
                  </button>
                </div>
                <div className={s.field}>
                  <span className={s.fieldLabel}>Lặp lại</span>
                  <button
                    type="button"
                    className={s.pickerBtn}
                    onClick={() => setRepOpen(true)}
                  >
                    <span className={s.pickerVal}>{repSummary}</span>
                    <PickerChev />
                  </button>
                </div>
              </div>

              <div className={s.field2}>
                <div className={s.field}>
                  <span className={s.fieldLabel}>Thời gian dùng</span>
                  <button
                    type="button"
                    className={s.pickerBtn}
                    onClick={() => setDurOpen(true)}
                  >
                    <span className={s.pickerVal}>{durSummary}</span>
                    <PickerChev />
                  </button>
                </div>
                <div className={s.field}>
                  <span className={s.fieldLabel}>Ngày bắt đầu</span>
                  <DatePicker
                    value={startDate}
                    onChange={setStartDate}
                    title="Chọn ngày bắt đầu"
                  />
                </div>
              </div>
            </>
          )}

          {!asNeeded && times.length > 0 ? (
            <div className={s.previewBox}>
              {durKey === "until_empty" ? (
                <p>
                  Uống <strong>{formatNumber(preview.kPerDay)} lần/ngày</strong> (
                  {times.join(", ")})
                  {isEveryDay ? "" : ` ${daysText(effectiveDays)}`}, dùng đến khi hết
                  từ {formatDate(startDate)}.
                </p>
              ) : preview.endDate === null ? (
                <p>
                  Uống <strong>{formatNumber(preview.kPerDay)} lần/ngày</strong> (
                  {times.join(", ")})
                  {isEveryDay ? "" : ` ${daysText(effectiveDays)}`}, dùng lâu dài từ{" "}
                  {formatDate(startDate)}.
                </p>
              ) : (
                <p>
                  Uống <strong>{formatNumber(preview.kPerDay)} lần/ngày</strong> (
                  {times.join(", ")})
                  {isEveryDay ? "" : ` ${daysText(effectiveDays)}`}, từ{" "}
                  {formatDate(startDate)} đến {formatDate(preview.endDate)}, tổng{" "}
                  <strong>{formatNumber(preview.count ?? 0)} lần</strong>.
                </p>
              )}
              {endBeforeStart && preview.endDate ? (
                <p className={s.previewWarn}>
                  Ngày kết thúc ({formatDate(preview.endDate)}) đang trước ngày bắt đầu.
                  Hãy chỉnh lại Thời gian dùng hoặc Ngày bắt đầu.
                </p>
              ) : endInPast && preview.endDate ? (
                <p className={s.previewWarn}>
                  Ngày kết thúc ({formatDate(preview.endDate)}) đã qua — sẽ không sinh
                  lịch nhắc mới.
                  <button
                    type="button"
                    className={s.linkBtn}
                    onClick={() => setStartDate(todayISO)}
                  >
                    Bắt đầu từ hôm nay
                  </button>
                </p>
              ) : partialToday ? (
                <p className={s.previewWarn}>
                  Hôm nay chỉ còn {formatNumber(preview.remainingToday ?? 0)} lần
                  (các giờ đã qua không tính).
                  <button
                    type="button"
                    className={s.linkBtn}
                    onClick={() => setStartDate(addDaysISO(todayISO, 1))}
                  >
                    Bắt đầu từ ngày mai
                  </button>
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <details className={s.safetyDetails}>
          <summary className={s.safetySummary}>
            <span className={s.safetySummaryLeft}>
              <Icon name="shield" />
              <span>Thông tin an toàn &amp; tồn kho</span>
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
            <div className={s.switchRow}>
              <div className={s.switchText}>
                <span className={s.switchTitle}>Thuốc quan trọng</span>
                <span className={s.switchSub}>
                  Quên liều này có thể nguy hiểm. Người theo dõi sẽ được báo sớm hơn.
                </span>
              </div>
              <Switch
                checked={critical}
                onChange={setCritical}
                aria-label="Đánh dấu thuốc quan trọng"
              />
            </div>

            <div>
              <div className={s.field3}>
                <label className={s.field}>
                  <span className={s.fieldLabel}>Trừ mỗi lần</span>
                  <input
                    className={s.inp}
                    name="dose_qty"
                    inputMode="decimal"
                    defaultValue={med ? String(med.dose_qty) : "1"}
                  />
                </label>
                <label className={s.field}>
                  <span className={s.fieldLabel}>Đơn vị</span>
                  <input
                    className={s.inp}
                    name="unit"
                    placeholder="viên"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                  />
                </label>
                <label className={s.field}>
                  <span className={s.fieldLabel}>Số còn</span>
                  <input
                    className={s.inp}
                    name="stock_qty"
                    inputMode="decimal"
                    placeholder="trống"
                    defaultValue={
                      med?.stock_qty != null ? String(med.stock_qty) : ""
                    }
                  />
                </label>
              </div>
              <p className={s.fieldHint} style={{ marginTop: "6px" }}>
                Để trống “Số còn” nếu không theo dõi tồn kho.
              </p>
            </div>

            {prescriptions.length > 0 ? (
              <div className={s.field}>
                <span className={s.fieldLabel}>Thuộc đơn nào</span>
                <button
                  type="button"
                  className={s.pickerBtn}
                  onClick={() => setRxOpen(true)}
                >
                  <span className={s.pickerVal}>{rxLabel}</span>
                  <PickerChev />
                </button>
              </div>
            ) : null}

            {!asNeeded ? (
              <label className={s.field}>
                <span className={s.fieldLabel}>
                  Khoảng cách tối thiểu giữa 2 lần (phút — tùy chọn)
                </span>
                <input
                  className={s.inp}
                  inputMode="numeric"
                  placeholder="Để trống nếu không cảnh báo (vd: 240)"
                  value={minInterval}
                  onChange={(e) => setMinInterval(e.target.value)}
                />
                <span className={s.fieldHint}>
                  Cảnh báo khi xác nhận liều quá gần liều vừa uống trước đó.
                </span>
              </label>
            ) : null}

            <label className={s.field}>
              <span className={s.fieldLabel}>Mô tả viên thuốc</span>
              <input
                className={s.inp}
                name="appearance"
                placeholder="viên tròn trắng, vỉ xanh"
                value={appearance}
                onChange={(e) => setAppearance(e.target.value)}
              />
            </label>

            <label className={s.field}>
              <span className={s.fieldLabel}>Nếu quên liều</span>
              <textarea
                className={s.inp}
                name="missed_dose_note"
                rows={2}
                placeholder="Chép nguyên văn lời dặn của bác sĩ hoặc dược sĩ"
                defaultValue={med?.missed_dose_note ?? ""}
              />
            </label>

            <label className={s.field}>
              <span className={s.fieldLabel}>Ghi chú</span>
              <textarea
                className={s.inp}
                name="notes"
                rows={2}
                placeholder="Không ghi tên bệnh"
                defaultValue={med?.notes ?? ""}
              />
            </label>
          </div>
        </details>

        {state.error ? (
          <p className={s.errBox} role="alert">
            {state.error}
          </p>
        ) : null}
      </form>

      {med ? (
        <div className={s.dangerCard}>
          <div className={s.dangerTitle}>
            <Icon name="trash" />
            <span>Ngừng hoặc xóa thuốc</span>
          </div>
          <form action={stopMed}>
            <input type="hidden" name="id" value={med.id} />
            <input type="hidden" name="person_id" value={personId} />
            <input type="hidden" name="return_to" value={cancelHref} />
            <Button type="submit" variant="danger">
              Ngừng thuốc này
            </Button>
          </form>
          {canHardDelete ? (
            <DangerAction
              action={deleteMed}
              fields={{ id: med.id, person_id: personId, return_to: cancelHref }}
              trigger="Xóa hẳn thuốc này"
              message="Thuốc này chưa có lần uống nào. Xóa hẳn sẽ gỡ bỏ thuốc và lịch nhắc khỏi hệ thống. Không thể hoàn tác. Nếu muốn giữ lịch sử, hãy chọn “Ngừng thuốc”."
              confirmLabel="Xóa hẳn"
            />
          ) : null}
        </div>
      ) : null}

      <div className={s.formSpacer} />

      <StickyFooter>
        <Button variant="secondary" href={cancelHref} prefetch>
          Hủy
        </Button>
        <Button
          type="submit"
          form="med-form"
          variant="primary"
          icon={<Icon name={asNeeded ? "check" : "bell"} />}
          disabled={pending}
        >
          {pending ? "Đang lưu…" : asNeeded ? "Lưu thuốc" : "Lưu và bật nhắc"}
        </Button>
      </StickyFooter>

      {/* ===== Các Bottom Sheet chọn giá trị ===== */}
      <MultiTimeSheet
        open={timeOpen}
        onClose={() => setTimeOpen(false)}
        times={times}
        onChange={setTimes}
      />

      <Sheet
        open={instrOpen}
        onClose={() => setInstrOpen(false)}
        title="Cách dùng theo bữa ăn"
      >
        <InsetGroup>
          {INSTR_OPTS.map((o) => (
            <InsetRow
              key={o.v || "none"}
              title={o.label}
              trailing={instr === o.v ? <CheckMark /> : null}
              onClick={() => {
                setInstr(o.v);
                setInstrOpen(false);
              }}
            />
          ))}
        </InsetGroup>
      </Sheet>

      <Sheet open={repOpen} onClose={() => setRepOpen(false)} title="Lặp lại">
        <InsetGroup>
          <InsetRow
            title="Mỗi ngày"
            trailing={everyDay ? <CheckMark /> : null}
            onClick={() => {
              setEveryDay(true);
              setDays([1, 2, 3, 4, 5, 6, 7]);
            }}
          />
          <InsetRow
            title="Ngày cụ thể trong tuần"
            trailing={!everyDay ? <CheckMark /> : null}
            onClick={() => setEveryDay(false)}
          />
        </InsetGroup>
        {!everyDay ? (
          <div className={s.dayGrid}>
            {DOW.map((x) => {
              const on = days.includes(x.d);
              return (
                <button
                  type="button"
                  key={x.d}
                  aria-pressed={on}
                  className={on ? `${s.dayBtn} ${s.dayBtnOn}` : s.dayBtn}
                  onClick={() => toggleDay(x.d)}
                >
                  {x.label}
                </button>
              );
            })}
          </div>
        ) : null}
        <div className={s.sheetDone}>
          <Button variant="primary" onClick={() => setRepOpen(false)}>
            Xong
          </Button>
        </div>
      </Sheet>

      <Sheet
        open={durOpen}
        onClose={() => {
          setDurErr(null);
          setDurOpen(false);
        }}
        title="Thời gian dùng"
      >
        <InsetGroup>
          <InsetRow
            title="Dùng lâu dài"
            subtitle="Nhắc mua thêm khi sắp hết"
            trailing={durKey === "long" ? <CheckMark /> : null}
            onClick={() => {
              setDurKey("long");
              setDurErr(null);
              setDurOpen(false);
            }}
          />
          <InsetRow
            title="Đến khi hết"
            subtitle="Uống hết hộp/đơn — không nhắc mua thêm"
            trailing={durKey === "until_empty" ? <CheckMark /> : null}
            onClick={() => {
              setDurKey("until_empty");
              setDurErr(null);
              setDurOpen(false);
            }}
          />
        </InsetGroup>

        <div className={s.sheetSec}>Đợt ngắn ngày</div>
        <div className={s.durChipGrid}>
          {QUICK_DAYS.map((k) => {
            const on = durKey === k;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                className={on ? `${s.durChip} ${s.durChipOn}` : s.durChip}
                onClick={() => {
                  setDurKey(k);
                  setDurErr(null);
                  setDurOpen(false);
                }}
              >
                {k} ngày
              </button>
            );
          })}
        </div>

        <InsetGroup>
          <InsetRow
            title="Số ngày khác"
            trailing={durKey === "custom" ? <CheckMark /> : null}
            onClick={() => {
              setDurKey("custom");
              setDurErr(null);
            }}
          />
          <InsetRow
            title="Đến ngày cụ thể"
            trailing={durKey === "until" ? <CheckMark /> : null}
            onClick={() => {
              setDurKey("until");
              setDurErr(null);
              const base = startDate > todayISO ? startDate : todayISO;
              if (!durEnd || durEnd < startDate) {
                setDurEnd(addDaysISO(base, 7));
              }
            }}
          />
        </InsetGroup>

        {durKey === "custom" ? (
          <div style={{ marginTop: "10px" }}>
            <input
              className={s.inp}
              type="number"
              inputMode="numeric"
              min={1}
              placeholder="Nhập số ngày (ví dụ: 20)"
              value={durN}
              onChange={(e) => {
                setDurN(e.target.value);
                setDurErr(null);
              }}
            />
          </div>
        ) : null}

        {durKey === "until" ? (
          <div style={{ marginTop: "10px" }}>
            <DatePicker
              value={durEnd}
              onChange={(v) => {
                setDurEnd(v);
                setDurErr(null);
              }}
              title="Chọn ngày kết thúc"
              min={startDate}
            />
          </div>
        ) : null}

        {durErr ? (
          <p className={s.errBox} role="alert" style={{ marginTop: "8px" }}>
            {durErr}
          </p>
        ) : null}

        {durKey === "custom" || durKey === "until" ? (
          <div className={s.sheetDone}>
            <Button
              variant="primary"
              onClick={() => {
                if (durKey === "custom") {
                  const n = Number(durN.trim());
                  if (!durN.trim() || !Number.isInteger(n) || n < 1) {
                    setDurErr("Nhập số ngày dùng hợp lệ (từ 1 ngày trở lên).");
                    return;
                  }
                } else if (durKey === "until") {
                  if (!durEnd) {
                    setDurErr("Chọn ngày kết thúc.");
                    return;
                  }
                  if (durEnd < startDate) {
                    setDurErr("Ngày kết thúc phải từ ngày bắt đầu trở đi.");
                    return;
                  }
                }
                setDurErr(null);
                setDurOpen(false);
              }}
            >
              Xong
            </Button>
          </div>
        ) : null}
      </Sheet>

      {prescriptions.length > 0 ? (
        <Sheet
          open={rxOpen}
          onClose={() => setRxOpen(false)}
          title="Thuộc đơn thuốc"
        >
          <InsetGroup>
            <InsetRow
              title="Không thuộc đơn"
              trailing={rxId === "" ? <CheckMark /> : null}
              onClick={() => {
                setRxId("");
                setRxOpen(false);
              }}
            />
            {prescriptions.map((rx) => (
              <InsetRow
                key={rx.id}
                title={rx.title}
                trailing={rxId === rx.id ? <CheckMark /> : null}
                onClick={() => {
                  setRxId(rx.id);
                  setRxOpen(false);
                }}
              />
            ))}
          </InsetGroup>
        </Sheet>
      ) : null}
    </div>
  );
}
