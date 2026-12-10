"use client";

import styles from "./ui.module.css";

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

/**
 * Chọn giờ kiểu 24h (Giờ : Phút) bằng hai dropdown — luôn HH:mm, không AM/PM.
 * value/onChange dùng chuỗi "HH:mm" (chuẩn giờ 24h).
 */
export default function TimePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (hhmm: string) => void;
}) {
  const [h = "08", m = "00"] = (value || "08:00").split(":");
  return (
    <div className={styles.timeSel}>
      <select
        className={styles.inp}
        value={h}
        aria-label="Giờ"
        onChange={(e) => onChange(`${e.target.value}:${m}`)}
      >
        {HOURS.map((x) => (
          <option key={x} value={x}>
            {x}
          </option>
        ))}
      </select>
      <span className={styles.timeColon} aria-hidden>:</span>
      <select
        className={styles.inp}
        value={m}
        aria-label="Phút"
        onChange={(e) => onChange(`${h}:${e.target.value}`)}
      >
        {MINUTES.map((x) => (
          <option key={x} value={x}>
            {x}
          </option>
        ))}
      </select>
    </div>
  );
}
