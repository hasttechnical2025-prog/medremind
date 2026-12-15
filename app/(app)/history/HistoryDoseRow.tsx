"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import type { DoseEvent } from "@/lib/types";
import { adherenceBadge } from "@/lib/doseStatus";
import { formatTime } from "@/lib/format";
import Icon from "../Icon";
import TimePicker from "../TimePicker";
import { editTaken, cancelConfirm, resendReminder } from "./actions";
import styles from "../ui.module.css";

// Nút lưu giờ (icon ✓) — hiện spinner quay khi đang lưu (useFormStatus: bám đúng thời gian gửi).
function SaveTimeButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={`${styles.iconBtn} ${styles.iconGo}`}
      aria-label="Lưu giờ"
      title="Lưu giờ"
      disabled={pending}
    >
      {pending ? (
        <span className={styles.iconSpin} aria-hidden="true" />
      ) : (
        <Icon name="check" className={styles.icoPlain} />
      )}
    </button>
  );
}

// Nút hủy ô sửa giờ (khóa trong lúc đang lưu để khỏi bấm nhầm).
function CancelEditButton({ onClick }: { onClick: () => void }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="button"
      className={styles.iconBtn}
      aria-label="Hủy"
      title="Hủy"
      onClick={onClick}
      disabled={pending}
    >
      <Icon name="x" className={styles.icoPlain} />
    </button>
  );
}

function ResendButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={styles.hPill} disabled={pending}>
      {pending ? (
        <span className={styles.iconSpin} aria-hidden="true" />
      ) : (
        <Icon name="bell" className={styles.icoPlain} />
      )}{" "}
      {pending ? "Đang gửi…" : "Gửi lại nhắc"}
    </button>
  );
}

function CancelConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={styles.dngGo} disabled={pending}>
      {pending ? "Đang gỡ…" : "Gỡ xác nhận"}
    </button>
  );
}

// Một dòng liều trong Lịch sử (dạng GỌN, đảo thứ bậc: giờ to trước, tên thuốc nhỏ sau).
// Nút admin cất sau nút "⋯": chạm mới lộ 2 nút gọn (Sửa giờ / Gỡ xác nhận; liều bỏ lỡ: Gửi lại nhắc).
// Chỉ MỘT liều mở "⋯" tại một lúc — mở liều khác thì liều này tự đóng (trạng thái open ở cha).
export default function HistoryDoseRow({
  dose,
  isAdmin,
  open,
  onToggle,
  onClose,
}: {
  dose: DoseEvent;
  isAdmin: boolean;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<null | "edit" | "cancel">(null);
  const [hhmm, setHhmm] = useState(
    dose.taken_at ? formatTime(dose.taken_at) : "08:00",
  );

  // Khi thẻ bị đóng (vì mở "⋯" ở liều khác), thu ô thao tác đang mở.
  useEffect(() => {
    if (!open) setMode(null);
  }, [open]);

  const badge = adherenceBadge(dose.status, dose.scheduled_at, dose.taken_at);
  const when = dose.taken_at ? formatTime(dose.taken_at) : "—";
  const dotCls =
    badge.kind === "ok"
      ? styles.statOk
      : badge.kind === "due"
        ? styles.statDue
        : styles.statLate; // late + bad (bỏ lỡ) dùng chấm đỏ
  const dotIcon =
    badge.kind === "ok" ? "check" : badge.kind === "bad" ? "xCircle" : "clock";

  // Admin chỉ thao tác được với liều đã uống (sửa giờ / gỡ) hoặc bỏ lỡ (gửi lại nhắc).
  const canAdmin =
    isAdmin && (dose.status === "taken" || dose.status === "missed");

  async function run(action: (fd: FormData) => Promise<void>, fd: FormData) {
    await action(fd);
    setMode(null);
    onClose();
  }

  return (
    <div className={styles.hRow2}>
      <div className={styles.hTop}>
        <span className={`${styles.statDot} ${dotCls}`} title={badge.label}>
          <Icon name={dotIcon} className={styles.icoPlain} />
        </span>
        <div className={styles.hMain}>
          <div className={styles.hLine}>
            <span className={styles.htime}>{when}</span>
            <span className={styles.hsched}>
              Lịch {formatTime(dose.scheduled_at)}
            </span>
          </div>
          <div className={styles.hNm}>{dose.medication.name}</div>
        </div>
        {canAdmin ? (
          <button
            type="button"
            className={styles.hMore}
            aria-label="Thao tác"
            aria-expanded={open}
            onClick={() => {
              setMode(null);
              onToggle();
            }}
          >
            <Icon name="more" className={styles.icoPlain} />
          </button>
        ) : null}
      </div>

      {/* Menu ⋯ : 2 nút gọn, căn phải. */}
      {canAdmin && open && !mode ? (
        dose.status === "taken" ? (
          <div className={styles.hActs}>
            <button
              type="button"
              className={styles.hPill}
              onClick={() => setMode("edit")}
            >
              <Icon name="pencil" className={styles.icoPlain} /> Sửa giờ
            </button>
            <button
              type="button"
              className={`${styles.hPill} ${styles.hPillDanger}`}
              onClick={() => setMode("cancel")}
            >
              <Icon name="undo" className={styles.icoPlain} /> Gỡ xác nhận
            </button>
          </div>
        ) : (
          <form
            action={(fd) => run(resendReminder, fd)}
            className={styles.hActs}
          >
            <input type="hidden" name="event_id" value={dose.id} />
            <ResendButton />
          </form>
        )
      ) : null}

      {/* Sửa giờ: ô chọn giờ + 2 nút icon. */}
      {canAdmin && open && mode === "edit" ? (
        <form action={(fd) => run(editTaken, fd)} className={styles.hEdit}>
          <input type="hidden" name="event_id" value={dose.id} />
          <input type="hidden" name="hhmm" value={hhmm} />
          <div className={styles.dngRow}>
            <TimePicker value={hhmm} onChange={setHhmm} />
            <SaveTimeButton />
            <CancelEditButton onClick={() => setMode(null)} />
          </div>
        </form>
      ) : null}

      {/* Gỡ xác nhận: cảnh báo + nút. */}
      {canAdmin && open && mode === "cancel" ? (
        <form
          action={(fd) => run(cancelConfirm, fd)}
          className={`${styles.dngBox} ${styles.hEdit}`}
        >
          <input type="hidden" name="event_id" value={dose.id} />
          <div className={styles.dngMsg}>
            Gỡ xác nhận đã uống của liều này? Liều trở lại &quot;chưa uống&quot; và
            hoàn lại số thuốc đã trừ. Có thể xác nhận lại sau.
          </div>
          <div className={styles.dngRow}>
            <CancelConfirmButton />
            <button
              type="button"
              className={styles.sec}
              onClick={() => setMode(null)}
            >
              Không
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
