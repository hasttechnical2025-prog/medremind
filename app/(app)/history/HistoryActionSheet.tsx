"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { DoseEvent } from "@/lib/types";
import { formatDate, formatTime } from "@/lib/format";
import { vnTimeOnDateToISO } from "@/lib/time";
import { markStale } from "@/lib/clientCache";
import Icon from "../Icon";
import Sheet from "../Sheet";
import { Button, InsetGroup, InsetRow, useToast } from "../ui";
import {
  editTaken,
  markMissedTaken,
  cancelConfirm,
  resendReminder,
} from "./actions";
import s from "./history.module.css";

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function parseHHmm(hhmm: string): [number, number] {
  const [h, m] = hhmm.split(":").map((x) => Number(x));
  return [
    Number.isFinite(h) ? Math.max(0, Math.min(23, h)) : 8,
    Number.isFinite(m) ? Math.max(0, Math.min(59, m)) : 0,
  ];
}

const QUICK_MINS = [0, 15, 30, 45];

/**
 * Bottom Sheet thao tác quản trị trên một liều trong Lịch sử (UIDesignSpec §4, §5):
 * - Liều đã uống: Sửa giờ uống (stepper 24h) hoặc Gỡ xác nhận (hoàn tồn kho).
 * - Liều bỏ lỡ: Ghi đã uống (nhập giờ thực tế + trừ tồn kho) hoặc Gửi lại nhắc ngay.
 */
export default function HistoryActionSheet({
  dose,
  personName,
  onClose,
}: {
  dose: DoseEvent | null;
  personName: string;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"menu" | "edit" | "markTaken" | "cancel">(
    "menu",
  );
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const { showToast } = useToast();

  useEffect(() => {
    if (!dose) return;
    setMode("menu");
    setBusy(false);
    setErr(null);
    const initial = dose.taken_at
      ? formatTime(dose.taken_at)
      : formatTime(dose.scheduled_at);
    const [h, m] = parseHHmm(initial);
    setHour(h);
    setMinute(m);
  }, [dose]);

  const title = !dose
    ? ""
    : mode === "edit"
      ? "Sửa giờ uống"
      : mode === "markTaken"
        ? "Ghi đã uống (nhập giờ thực tế)"
        : mode === "cancel"
          ? "Gỡ xác nhận liều này?"
          : dose.medication.name;

  async function handleSaveTime() {
    if (!dose || busy) return;
    const hhmm = `${pad2(hour)}:${pad2(minute)}`;
    const candidateISO = vnTimeOnDateToISO(dose.scheduled_at, hhmm);
    if (new Date(candidateISO).getTime() > Date.now() + 5 * 60000) {
      setErr("Giờ uống không thể ở tương lai.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.set("event_id", dose.id);
      fd.set("hhmm", hhmm);
      if (mode === "markTaken") {
        await markMissedTaken(fd);
        markStale("tab:today");
        markStale("tab:stock");
        onClose();
        router.refresh();
        showToast(`Đã ghi uống lúc ${hhmm} và trừ tồn kho`);
      } else {
        await editTaken(fd);
        markStale("tab:today");
        onClose();
        router.refresh();
        showToast(`Đã cập nhật giờ uống thành ${hhmm}`);
      }
    } catch {
      setErr("Chưa lưu được. Kiểm tra mạng và thử lại.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelConfirm() {
    if (!dose || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.set("event_id", dose.id);
      await cancelConfirm(fd);
      markStale("tab:today");
      markStale("tab:stock");
      onClose();
      router.refresh();
      showToast("Đã gỡ xác nhận và hoàn tồn kho");
    } catch {
      setErr("Chưa thực hiện được. Kiểm tra mạng và thử lại.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (!dose || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.set("event_id", dose.id);
      await resendReminder(fd);
      onClose();
      router.refresh();
      showToast("Đã gửi lại nhắc");
    } catch {
      setErr("Chưa gửi được nhắc. Thử lại sau.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={dose != null} onClose={busy ? () => {} : onClose} title={title}>
      {dose ? (
        <>
          <p className={s.sheetMeta}>
            <strong>{personName}</strong> · Ngày{" "}
            <strong>{formatDate(dose.scheduled_at)}</strong>
            {dose.medication?.as_needed ? (
              <>
                {" "}
                · <strong>Dùng khi cần</strong>
              </>
            ) : (
              <>
                {" "}
                · Lịch <strong>{formatTime(dose.scheduled_at)}</strong>
              </>
            )}
            {dose.taken_at ? (
              <>
                {" "}
                · Đã uống <strong>{formatTime(dose.taken_at)}</strong>
              </>
            ) : (
              " · Chưa xác nhận"
            )}
            {dose.override_reason ? (
              <>
                <br />
                Lý do ghi đè: <strong>{dose.override_reason}</strong>
              </>
            ) : null}
          </p>

          {err ? (
            <div className={s.sheetErr} role="alert">
              {err}
            </div>
          ) : null}

          {mode === "menu" ? (
            <>
              <InsetGroup>
                {dose.status === "taken" ? (
                  <>
                    <InsetRow
                      icon={<Icon name="pencil" />}
                      title="Sửa giờ uống"
                      subtitle="Chỉnh lại giờ uống thực tế (giữ nguyên ngày)"
                      chevron
                      onClick={() => {
                        setErr(null);
                        setMode("edit");
                      }}
                    />
                    <InsetRow
                      icon={<Icon name="undo" />}
                      iconTone="bad"
                      title={
                        <span style={{ color: "var(--bad)" }}>
                          Gỡ xác nhận liều này
                        </span>
                      }
                      subtitle="Trả về chưa uống và hoàn lại số thuốc đã trừ"
                      chevron
                      onClick={() => {
                        setErr(null);
                        setMode("cancel");
                      }}
                    />
                  </>
                ) : (
                  <>
                    <InsetRow
                      icon={<Icon name="check" />}
                      iconTone="acc"
                      title="Ghi đã uống (nhập giờ thực tế)"
                      subtitle="Dùng khi đã uống nhưng quên bấm xác nhận"
                      chevron
                      onClick={() => {
                        setErr(null);
                        setMode("markTaken");
                      }}
                    />
                    <InsetRow
                      icon={<Icon name="bell" />}
                      iconTone="warn"
                      title={busy ? "Đang gửi lại nhắc…" : "Gửi lại nhắc ngay"}
                      subtitle="Gửi thông báo tới tài khoản nhận nhắc của người này"
                      onClick={handleResend}
                    />
                  </>
                )}
              </InsetGroup>
              <div className={s.sheetActions}>
                <Button variant="secondary" disabled={busy} onClick={onClose}>
                  Đóng
                </Button>
              </div>
            </>
          ) : null}

          {mode === "edit" || mode === "markTaken" ? (
            <>
              {mode === "markTaken" ? (
                <div className={s.sheetWarn}>
                  Chỉ ghi lại giờ đã uống thực tế (hệ thống sẽ trừ tồn kho nếu có).
                  Không tự ý uống bù gấp đôi khi đã bỏ qua liều.
                </div>
              ) : null}
              <div className={s.timePickerBox}>
                <div className={s.timeRow}>
                  <div className={s.stepper}>
                    <button
                      type="button"
                      aria-label="Giảm giờ"
                      disabled={busy}
                      onClick={() => {
                        setErr(null);
                        setHour((h) => (h + 23) % 24);
                      }}
                    >
                      −
                    </button>
                    <span>{pad2(hour)}</span>
                    <button
                      type="button"
                      aria-label="Tăng giờ"
                      disabled={busy}
                      onClick={() => {
                        setErr(null);
                        setHour((h) => (h + 1) % 24);
                      }}
                    >
                      +
                    </button>
                  </div>
                  <span className={s.timeColon} aria-hidden="true">
                    :
                  </span>
                  <div className={s.stepper}>
                    <button
                      type="button"
                      aria-label="Giảm phút"
                      disabled={busy}
                      onClick={() => {
                        setErr(null);
                        setMinute((m) => (m + 59) % 60);
                      }}
                    >
                      −
                    </button>
                    <span>{pad2(minute)}</span>
                    <button
                      type="button"
                      aria-label="Tăng phút"
                      disabled={busy}
                      onClick={() => {
                        setErr(null);
                        setMinute((m) => (m + 1) % 60);
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className={s.minQuick}>
                  {QUICK_MINS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={busy}
                      className={
                        minute === m ? `${s.minChip} ${s.minChipOn}` : s.minChip
                      }
                      onClick={() => {
                        setErr(null);
                        setMinute(m);
                      }}
                    >
                      :{pad2(m)}
                    </button>
                  ))}
                </div>
              </div>
              <div className={s.sheetActions}>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    setErr(null);
                    setMode("menu");
                  }}
                >
                  Quay lại
                </Button>
                <Button
                  variant="primary"
                  icon={<Icon name="check" />}
                  disabled={busy}
                  onClick={handleSaveTime}
                >
                  {busy ? "Đang lưu…" : `Lưu ${pad2(hour)}:${pad2(minute)}`}
                </Button>
              </div>
            </>
          ) : null}

          {mode === "cancel" ? (
            <>
              <div className={s.sheetWarn}>
                Gỡ xác nhận đã uống của <strong>{dose.medication.name}</strong>? Liều
                sẽ trở lại trạng thái chưa uống và hoàn lại số thuốc đã trừ vào tồn
                kho.
              </div>
              <div className={s.sheetActions}>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    setErr(null);
                    setMode("menu");
                  }}
                >
                  Không
                </Button>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={handleCancelConfirm}
                >
                  {busy ? "Đang gỡ…" : "Gỡ xác nhận"}
                </Button>
              </div>
            </>
          ) : null}
        </>
      ) : null}
    </Sheet>
  );
}
