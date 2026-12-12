"use client";

import { useState } from "react";
import TimePicker from "../TimePicker";
import { formatTime } from "@/lib/format";
import { editTaken, cancelConfirm, resendReminder } from "./actions";
import styles from "../ui.module.css";

// Công cụ admin cho một dòng Lịch sử: sửa giờ / hủy xác nhận (liều đã uống) hoặc gửi lại nhắc (liều bỏ lỡ).
export default function HistoryAdminRow({
  eventId,
  status,
  takenAt,
}: {
  eventId: string;
  status: string;
  takenAt: string | null;
}) {
  const [mode, setMode] = useState<null | "edit" | "cancel">(null);
  const [hhmm, setHhmm] = useState(takenAt ? formatTime(takenAt) : "08:00");
  const [busy, setBusy] = useState(false);

  if (status === "taken") {
    if (mode === "edit") {
      return (
        <form
          action={editTaken}
          className={styles.dngRow}
          style={{ marginTop: "0.5rem", flexWrap: "wrap" }}
          onSubmit={() => setBusy(true)}
        >
          <input type="hidden" name="event_id" value={eventId} />
          <input type="hidden" name="hhmm" value={hhmm} />
          <TimePicker value={hhmm} onChange={setHhmm} />
          <button type="submit" className={styles.doneBtn} disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu giờ"}
          </button>
          <button type="button" className={styles.sec} onClick={() => setMode(null)}>
            Hủy
          </button>
        </form>
      );
    }
    if (mode === "cancel") {
      return (
        <form
          action={cancelConfirm}
          className={styles.dngBox}
          style={{ marginTop: "0.5rem" }}
          onSubmit={() => setBusy(true)}
        >
          <input type="hidden" name="event_id" value={eventId} />
          <div className={styles.dngMsg}>
            Gỡ xác nhận đã uống của liều này? Liều trở lại &quot;chưa uống&quot; và hoàn lại số
            thuốc đã trừ. Có thể xác nhận lại sau.
          </div>
          <div className={styles.dngRow}>
            <button type="submit" className={styles.dngGo} disabled={busy}>
              {busy ? "Đang gỡ…" : "Gỡ xác nhận"}
            </button>
            <button type="button" className={styles.sec} onClick={() => setMode(null)}>
              Không
            </button>
          </div>
        </form>
      );
    }
    return (
      <div className={styles.dngRow} style={{ marginTop: "0.5rem" }}>
        <button type="button" className={styles.sec} onClick={() => setMode("edit")}>
          Sửa giờ
        </button>
        <button type="button" className={styles.dngBtn} onClick={() => setMode("cancel")}>
          Gỡ xác nhận
        </button>
      </div>
    );
  }

  if (status === "missed") {
    return (
      <form
        action={resendReminder}
        style={{ marginTop: "0.5rem" }}
        onSubmit={() => setBusy(true)}
      >
        <input type="hidden" name="event_id" value={eventId} />
        <button type="submit" className={styles.sec} disabled={busy}>
          {busy ? "Đang gửi…" : "Gửi lại nhắc"}
        </button>
      </form>
    );
  }

  return null;
}
