"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { checkDoseSafety } from "@/lib/asNeeded";
import { markStale } from "@/lib/clientCache";
import { formatDateTime, formatNumber, formatTime } from "@/lib/format";
import type { AsNeededMed } from "@/lib/types";
import Icon from "./Icon";
import Sheet from "./Sheet";
import { Badge, Button, InsetGroup, InsetRow, useToast } from "./ui";
import s from "./today.module.css";

function mapAsNeededError(msg: string): string {
  switch (msg) {
    case "over_max_per_day":
      return "Đã đạt số lần tối đa trong ngày. Không thể ghi thêm.";
    case "too_soon_interval":
      return "Chưa đủ khoảng cách tối thiểu kể từ lần uống trước.";
    case "override_reason_required":
      return "Cần nhập lý do ghi đè trước khi lưu.";
    case "forbidden":
      return "Bạn không có quyền ghi nhận liều uống.";
    case "taken_at_in_future":
      return "Giờ uống không thể ở tương lai.";
    case "taken_at_too_old":
      return "Giờ uống quá cũ. Nhờ quản trị viên ghi giúp.";
    case "not_authenticated":
      return "Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.";
    default:
      return "Chưa lưu được. Kiểm tra mạng và thử lại.";
  }
}

/**
 * Khối "Thuốc dùng khi cần" (M2 / C3) trong chi tiết Hôm nay của một người.
 * Hiển thị số lần đã dùng hôm nay (UTC+7), lần gần nhất, nút "Ghi đã uống",
 * chặn cứng quá liều với user, và cho admin ghi đè kèm lý do bắt buộc.
 */
export default function AsNeededSection({
  personName,
  meds,
  now,
  canConfirm,
  isAdmin,
  onLogged,
}: {
  personName: string;
  meds: AsNeededMed[];
  now: Date;
  canConfirm: boolean;
  isAdmin: boolean;
  onLogged: (medId: string, takenISO: string) => void;
}) {
  const [selected, setSelected] = useState<AsNeededMed | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const { showToast } = useToast();

  if (!meds.length) return null;

  const nowISO = now.toISOString();

  function openLog(med: AsNeededMed) {
    setSelected(med);
    setReason("");
    setErr(null);
    setBusy(false);
  }

  async function submitLog(isOverride: boolean) {
    if (!selected || busy) return;
    const trimmed = reason.trim();
    if (isOverride && !trimmed) {
      setErr("Vui lòng nhập lý do ghi đè (không ghi tên bệnh).");
      return;
    }
    setBusy(true);
    setErr(null);
    const takenISO = new Date().toISOString();
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("mr_log_as_needed", {
        p_medication_id: selected.id,
        p_taken_at: takenISO,
        p_override_reason: isOverride ? trimmed : null,
      });
      if (error) {
        setErr(mapAsNeededError(error.message));
        setBusy(false);
        return;
      }
      const medName = selected.name;
      onLogged(selected.id, takenISO);
      markStale("tab:history");
      markStale("tab:stock");
      setSelected(null);
      setBusy(false);
      showToast(
        isOverride
          ? `Đã ghi đè ${medName} lúc ${formatTime(takenISO)}`
          : `Đã ghi uống ${medName} lúc ${formatTime(takenISO)}`,
      );
      router.refresh();
    } catch {
      setErr("Chưa lưu được. Kiểm tra mạng và thử lại.");
      setBusy(false);
    }
  }

  const selCheck = selected
    ? checkDoseSafety({
        takenTimestampsISO: selected.recent_taken,
        candidateISO: new Date().toISOString(),
        maxPerDay: selected.max_per_day,
        minIntervalMinutes: selected.min_interval_minutes,
      })
    : null;
  const blocked = Boolean(selCheck && (selCheck.overMax || selCheck.tooSoon));

  return (
    <div className={s.stack} style={{ gap: "8px" }}>
      <div className={s.secTitle}>Thuốc dùng khi cần</div>

      <InsetGroup>
        {meds.map((m) => {
          const check = checkDoseSafety({
            takenTimestampsISO: m.recent_taken,
            candidateISO: nowISO,
            maxPerDay: m.max_per_day,
            minIntervalMinutes: m.min_interval_minutes,
          });
          const countPart =
            m.max_per_day != null
              ? `Hôm nay: ${formatNumber(check.countToday)}/${formatNumber(m.max_per_day)} lần`
              : check.countToday > 0
                ? `Hôm nay: ${formatNumber(check.countToday)} lần`
                : "Hôm nay chưa dùng";
          const lastPart = check.lastTakenISO
            ? `gần nhất ${formatTime(check.lastTakenISO)}`
            : null;
          const descParts = [
            m.dose_text,
            m.appearance,
            countPart,
            lastPart,
          ].filter(Boolean);

          const iconTone = check.overMax
            ? "bad"
            : check.tooSoon
              ? "warn"
              : "acc";

          return (
            <InsetRow
              key={m.id}
              icon={<Icon name="pill" />}
              iconTone={iconTone}
              title={
                <>
                  <span>{m.name}</span>
                  {m.is_critical ? <Badge tone="crit">Quan trọng</Badge> : null}
                  {check.overMax ? (
                    <Badge tone="late">Đủ tối đa</Badge>
                  ) : check.tooSoon ? (
                    <Badge tone="due">Chưa đủ giãn cách</Badge>
                  ) : null}
                </>
              }
              subtitle={descParts.join(" · ")}
              trailing={
                canConfirm ? (
                  <button
                    type="button"
                    className={
                      check.overMax || check.tooSoon
                        ? `${s.prnBtn} ${s.prnBtnWarn}`
                        : s.prnBtn
                    }
                    onClick={() => openLog(m)}
                  >
                    Ghi đã uống
                  </button>
                ) : null
              }
            />
          );
        })}
      </InsetGroup>

      <Sheet
        open={selected != null}
        onClose={() => {
          if (!busy) setSelected(null);
        }}
        title={selected ? `Ghi đã uống · ${selected.name}` : ""}
      >
        {selected && selCheck ? (
          <>
            <p className={s.sheetDesc}>
              <strong>{personName}</strong> · {selected.dose_text}
              {selected.appearance ? ` · ${selected.appearance}` : ""}
            </p>

            {blocked ? (
              <div className={s.dangerAlert} role="alert">
                <div className={s.dangerAlertHead}>
                  <Icon name="alertTri" />
                  <span>Cảnh báo quá liều / chưa đủ khoảng cách</span>
                </div>
                {selCheck.overMax && selected.max_per_day != null ? (
                  <p className={s.dangerAlertLine}>
                    Đã dùng{" "}
                    <strong>
                      {formatNumber(selCheck.countToday)}/
                      {formatNumber(selected.max_per_day)} lần
                    </strong>{" "}
                    trong ngày hôm nay (đạt mốc tối đa).
                  </p>
                ) : null}
                {selCheck.tooSoon &&
                selected.min_interval_minutes != null &&
                selCheck.lastTakenISO ? (
                  <p className={s.dangerAlertLine}>
                    Lần gần nhất lúc{" "}
                    <strong>{formatDateTime(selCheck.lastTakenISO)}</strong> — mới
                    cách{" "}
                    <strong>
                      {formatNumber(selCheck.minutesSinceLast ?? 0)} phút
                    </strong>{" "}
                    (mốc tối thiểu{" "}
                    {formatNumber(selected.min_interval_minutes)} phút).
                    {selCheck.nextAllowedAtISO ? (
                      <>
                        <br />
                        Mốc kế tiếp đủ giãn cách:{" "}
                        <strong>
                          {formatDateTime(selCheck.nextAllowedAtISO)}
                        </strong>
                        .
                      </>
                    ) : null}
                  </p>
                ) : null}
                <p className={s.dangerAlertHint}>
                  Mốc kiểm tra do quản trị nhập theo lời dặn bác sĩ/dược sĩ. App không
                  tự tính liều.
                </p>
              </div>
            ) : (
              <div className={s.sheetTimeBox}>
                Giờ uống sẽ ghi nhận:{" "}
                <strong>{formatDateTime(new Date())}</strong>
                {selected.max_per_day != null ? (
                  <>
                    <br />
                    Sau lần này:{" "}
                    <strong>
                      {formatNumber(selCheck.countToday + 1)}/
                      {formatNumber(selected.max_per_day)} lần
                    </strong>{" "}
                    hôm nay.
                  </>
                ) : null}
              </div>
            )}

            {blocked && isAdmin ? (
              <label className={s.overrideField}>
                <span className={s.overrideLabel}>
                  Lý do ghi đè (chỉ quản trị — bắt buộc, không ghi tên bệnh)
                </span>
                <textarea
                  className={s.overrideInput}
                  rows={2}
                  placeholder="Ví dụ: Theo chỉ định trực tiếp của bác sĩ"
                  value={reason}
                  disabled={busy}
                  onChange={(e) => {
                    setErr(null);
                    setReason(e.target.value);
                  }}
                />
              </label>
            ) : null}

            {blocked && !isAdmin ? (
              <p className={s.blockNote}>
                Không thể ghi thêm để tránh quá liều. Vui lòng hỏi bác sĩ hoặc dược
                sĩ, hoặc liên hệ quản trị viên gia đình nếu có chỉ định riêng.
              </p>
            ) : null}

            {err ? (
              <div className={s.errMsg} role="alert" style={{ marginBottom: "10px" }}>
                {err}
              </div>
            ) : null}

            <div className={s.sheetActions}>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => setSelected(null)}
              >
                {blocked && !isAdmin ? "Đóng" : "Hủy"}
              </Button>
              {!blocked ? (
                <Button
                  variant="primary"
                  icon={<Icon name="check" />}
                  disabled={busy}
                  onClick={() => submitLog(false)}
                >
                  {busy ? "Đang ghi…" : "Xác nhận đã uống"}
                </Button>
              ) : isAdmin ? (
                <Button
                  variant="danger"
                  disabled={busy || !reason.trim()}
                  onClick={() => submitLog(true)}
                >
                  {busy ? "Đang lưu…" : "Ghi đè & lưu"}
                </Button>
              ) : null}
            </div>
          </>
        ) : null}
      </Sheet>
    </div>
  );
}
