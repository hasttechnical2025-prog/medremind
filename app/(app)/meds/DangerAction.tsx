"use client";

import { useState } from "react";
import styles from "../ui.module.css";

/** Nút xóa nguy hiểm: bấm -> hiện hộp xác nhận -> (tùy chọn) gõ đúng chữ -> xác nhận.
 *  `action` là server action, nhận FormData (các khóa trong `fields`). */
export default function DangerAction({
  action,
  fields,
  trigger,
  message,
  confirmLabel,
  requireType,
}: {
  action: (fd: FormData) => Promise<void>;
  fields: Record<string, string>;
  trigger: string;
  message: string;
  confirmLabel: string;
  requireType?: string;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = !requireType || typed.trim() === requireType.trim();

  if (!open) {
    return (
      <button type="button" className={styles.dngBtn} onClick={() => setOpen(true)}>
        {trigger}
      </button>
    );
  }

  return (
    <form action={action} className={styles.dngBox} onSubmit={() => setBusy(true)}>
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <div className={styles.dngMsg}>{message}</div>
      {requireType ? (
        <input
          className={styles.inp}
          placeholder={`Gõ đúng: ${requireType}`}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          aria-label="Gõ tên để xác nhận"
          autoFocus
        />
      ) : null}
      <div className={styles.dngRow}>
        <button type="submit" className={styles.dngGo} disabled={!ready || busy}>
          {busy ? "Đang xóa…" : confirmLabel}
        </button>
        <button
          type="button"
          className={styles.sec}
          onClick={() => {
            setOpen(false);
            setTyped("");
          }}
        >
          Hủy
        </button>
      </div>
    </form>
  );
}
