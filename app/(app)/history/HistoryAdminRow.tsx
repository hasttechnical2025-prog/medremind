"use client";

import { useState } from "react";
import TimePicker from "../TimePicker";
import Icon from "../Icon";
import { formatTime } from "@/lib/format";
import { editTaken, cancelConfirm, resendReminder } from "./actions";
import styles from "../ui.module.css";

// Công cụ admin cho một dòng Lịch sử: nút icon gọn (sửa giờ / gỡ xác nhận cho liều đã uống,
// gửi lại nhắc cho liều bỏ lỡ). Bấm icon mới mở ô thao tác có chữ đầy đủ.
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

  // Bọc server action trong handler client: await xong thì đóng ô thao tác và reset trạng thái.
  // Nếu để action chạy trực tiếp, client component không unmount nên nút kẹt "Đang lưu…".
  async function run(action: (fd: FormData) => Promise<void>, fd: FormData, closePanel = true) {
    setBusy(true);
    try {
      await action(fd);
      if (closePanel) setMode(null);
    } finally {
      setBusy(false);
    }
  }

  if (status === "taken") {
    if (mode === "edit") {
      return (
        <form
          action={(fd) => run(editTaken, fd)}
          className={styles.hpanel}
        >
          <input type="hidden" name="event_id" value={eventId} />
          <input type="hidden" name="hhmm" value={hhmm} />
          <div className={styles.dngRow}>
            <TimePicker value={hhmm} onChange={setHhmm} />
            <button
              type="submit"
              className={`${styles.iconBtn} ${styles.iconGo}`}
              aria-label="Lưu giờ"
              title="Lưu giờ"
              disabled={busy}
            >
              {busy ? (
                <span className={styles.iconSpin} aria-hidden="true" />
              ) : (
                <Icon name="check" className={styles.icoPlain} />
              )}
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              aria-label="Hủy"
              title="Hủy"
              onClick={() => setMode(null)}
              disabled={busy}
            >
              <Icon name="x" className={styles.icoPlain} />
            </button>
          </div>
        </form>
      );
    }
    if (mode === "cancel") {
      return (
        <form
          action={(fd) => run(cancelConfirm, fd)}
          className={`${styles.dngBox} ${styles.hpanel}`}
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
      <span className={styles.hactions}>
        <button
          type="button"
          className={styles.iconBtn}
          aria-label="Sửa giờ"
          title="Sửa giờ"
          onClick={() => setMode("edit")}
        >
          <Icon name="pencil" className={styles.icoPlain} />
        </button>
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.iconDanger}`}
          aria-label="Gỡ xác nhận"
          title="Gỡ xác nhận"
          onClick={() => setMode("cancel")}
        >
          <Icon name="undo" className={styles.icoPlain} />
        </button>
      </span>
    );
  }

  if (status === "missed") {
    return (
      <form
        action={(fd) => run(resendReminder, fd, false)}
        className={styles.hactions}
      >
        <input type="hidden" name="event_id" value={eventId} />
        <button
          type="submit"
          className={styles.iconBtn}
          aria-label="Gửi lại nhắc"
          title="Gửi lại nhắc"
          disabled={busy}
        >
          <Icon name="bell" className={styles.icoPlain} />
        </button>
      </form>
    );
  }

  return null;
}
