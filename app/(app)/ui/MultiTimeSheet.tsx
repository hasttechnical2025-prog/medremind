"use client";

import { useState } from "react";
import Sheet from "../Sheet";
import kit from "./ui-kit.module.css";

const COMMON_TIMES = [
  "06:00",
  "07:00",
  "07:30",
  "08:00",
  "11:30",
  "12:00",
  "17:30",
  "19:00",
  "19:30",
  "20:00",
  "21:00",
  "22:00",
];

const PRESETS: { label: string; times: string[] }[] = [
  { label: "1 lần · 08:00", times: ["08:00"] },
  { label: "2 lần · 08:00, 19:00", times: ["08:00", "19:00"] },
  { label: "3 lần · Sáng, Trưa, Tối", times: ["07:30", "12:00", "19:00"] },
];

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/**
 * Bottom Sheet chọn NHIỀU khung giờ uống trong ngày (UIDesignSpec §5, Nhóm 3).
 * Hỗ trợ: chọn nhanh 1–3 cữ, lưới bật/tắt nhiều mốc giờ, và thêm giờ lẻ 24h (HH:mm).
 */
export default function MultiTimeSheet({
  open,
  onClose,
  times,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  times: string[];
  onChange: (next: string[]) => void;
}) {
  const [customH, setCustomH] = useState(12);
  const [customM, setCustomM] = useState(30);

  function toggleTime(t: string) {
    if (times.includes(t)) {
      onChange(times.filter((x) => x !== t));
    } else {
      onChange([...times, t].sort());
    }
  }

  function addCustom() {
    const t = `${pad2(customH)}:${pad2(customM)}`;
    if (!times.includes(t)) {
      onChange([...times, t].sort());
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Giờ uống trong ngày">
      <div className={kit.timeSectionLabel}>
        Đã chọn ({times.length} khung giờ/ngày)
      </div>
      <div className={kit.timeChips}>
        {times.length ? (
          times.map((t) => (
            <span key={t} className={kit.timeChip}>
              {t}
              <button
                type="button"
                className={kit.timeChipX}
                aria-label={`Bỏ giờ ${t}`}
                onClick={() => toggleTime(t)}
              >
                ×
              </button>
            </span>
          ))
        ) : (
          <span className={kit.timeEmpty}>
            Chưa chọn giờ nào. Chạm các mốc bên dưới để thêm.
          </span>
        )}
      </div>

      <div className={kit.timeSectionLabel}>Chọn nhanh theo cữ</div>
      <div className={kit.presetRow}>
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            className={kit.presetBtn}
            onClick={() => onChange([...p.times])}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className={kit.timeSectionLabel}>Chạm để bật / tắt nhiều giờ</div>
      <div className={kit.timeGrid}>
        {COMMON_TIMES.map((t) => {
          const on = times.includes(t);
          return (
            <button
              key={t}
              type="button"
              className={on ? `${kit.timeOpt} ${kit.timeOptOn}` : kit.timeOpt}
              aria-pressed={on}
              onClick={() => toggleTime(t)}
            >
              {t}
            </button>
          );
        })}
      </div>

      <div className={kit.customTimeRow}>
        <div>
          <div className={kit.timeSectionLabel} style={{ marginTop: 0 }}>
            Hoặc thêm giờ lẻ (24h)
          </div>
          <div className={kit.customStepperWrap}>
            <div className={kit.stepper}>
              <button
                type="button"
                aria-label="Giảm giờ"
                onClick={() => setCustomH((h) => (h + 23) % 24)}
              >
                −
              </button>
              <span>{pad2(customH)}</span>
              <button
                type="button"
                aria-label="Tăng giờ"
                onClick={() => setCustomH((h) => (h + 1) % 24)}
              >
                +
              </button>
            </div>
            <strong>:</strong>
            <div className={kit.stepper}>
              <button
                type="button"
                aria-label="Giảm 5 phút"
                onClick={() => setCustomM((m) => (m + 55) % 60)}
              >
                −
              </button>
              <span>{pad2(customM)}</span>
              <button
                type="button"
                aria-label="Tăng 5 phút"
                onClick={() => setCustomM((m) => (m + 5) % 60)}
              >
                +
              </button>
            </div>
          </div>
        </div>
        <button type="button" className={kit.customAddBtn} onClick={addCustom}>
          + Thêm
        </button>
      </div>

      <button type="button" className={kit.sheetDoneBtn} onClick={onClose}>
        Xong ({times.length} khung giờ)
      </button>
    </Sheet>
  );
}
