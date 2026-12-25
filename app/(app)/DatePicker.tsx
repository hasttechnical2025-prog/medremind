"use client";

import { useState } from "react";
import { formatDate } from "@/lib/format";
import { vnToday } from "@/lib/time";
import Sheet from "./Sheet";
import styles from "./ui.module.css";

const DOW = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Ô chọn ngày dùng chung: luôn HIỂN THỊ DD/MM/YYYY (không lệ thuộc định dạng máy).
 * Bấm mở lịch tự vẽ trong Sheet; chọn ngày là xong.
 * value/onChange dùng chuỗi "YYYY-MM-DD" (chuẩn lưu trữ). Cha tự giữ hidden input nếu cần gửi form.
 */
export default function DatePicker({
  value,
  onChange,
  title = "Chọn ngày",
  min,
}: {
  value: string;
  onChange: (iso: string) => void;
  title?: string;
  min?: string;
}) {
  const [open, setOpen] = useState(false);
  const today = vnToday().iso;
  const base = value || today;
  const [vy, setVy] = useState(Number(base.slice(0, 4)));
  const [vm, setVm] = useState(Number(base.slice(5, 7)) - 1);

  function openCal() {
    const b = value || today;
    setVy(Number(b.slice(0, 4)));
    setVm(Number(b.slice(5, 7)) - 1);
    setOpen(true);
  }
  function move(step: number) {
    let m = vm + step;
    let y = vy;
    if (m < 0) { m = 11; y -= 1; }
    if (m > 11) { m = 0; y += 1; }
    setVm(m);
    setVy(y);
  }

  const offset = (new Date(vy, vm, 1).getDay() + 6) % 7; // 0 = Thứ Hai
  const dim = new Date(vy, vm + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= dim; d++) cells.push(d);

  function pick(d: number) {
    const iso = `${vy}-${pad(vm + 1)}-${pad(d)}`;
    if (min && iso < min) return;
    onChange(iso);
    setOpen(false);
  }

  return (
    <>
      <button type="button" className={styles.picker} onClick={openCal}>
        <span className={styles.pickerVal}>{value ? formatDate(value) : "Chọn ngày"}</span>
        <svg
          className={styles.pickerArw}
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
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <div className={styles.calHead}>
          <button type="button" className={styles.calNav} onClick={() => move(-1)} aria-label="Tháng trước">
            ‹
          </button>
          <span className={styles.calTitle}>Tháng {vm + 1}/{vy}</span>
          <button type="button" className={styles.calNav} onClick={() => move(1)} aria-label="Tháng sau">
            ›
          </button>
        </div>
        <div className={styles.calGrid}>
          {DOW.map((l) => (
            <div key={l} className={styles.calDow}>{l}</div>
          ))}
        </div>
        <div className={styles.calGrid} style={{ marginTop: 4 }}>
          {cells.map((d, i) => {
            if (d === null) return <span key={`b${i}`} className={`${styles.calDay} ${styles.calBlank}`} />;
            const iso = `${vy}-${pad(vm + 1)}-${pad(d)}`;
            const sel = iso === value;
            const disabled = min ? iso < min : false;
            return (
              <button
                key={iso}
                type="button"
                disabled={disabled}
                className={sel ? `${styles.calDay} ${styles.calDayOn}` : styles.calDay}
                onClick={() => pick(d)}
              >
                {d}
              </button>
            );
          })}
        </div>
      </Sheet>
    </>
  );
}
