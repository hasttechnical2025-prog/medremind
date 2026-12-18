"use client";

import { useEffect, useMemo, useState } from "react";
import { formatNumber } from "@/lib/format";
import {
  buildComplianceReport,
  REPORT_DISCLAIMER,
  REPORT_DISCLAIMER_SUB,
  type ReportDoseInput,
  type ReportRange,
} from "@/lib/report";
import Icon from "../../Icon";
import { Badge, Button, InsetGroup, InsetRow, useToast } from "../../ui";
import s from "./report.module.css";

export interface ReportPersonData {
  id: string;
  name: string;
  doses: ReportDoseInput[];
}

function parseFilename(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const m = /filename="?([^";]+)"?/i.exec(header);
  return m?.[1]?.trim() || fallback;
}

export default function ReportView({
  people,
  initialPersonId,
  initialRange,
  nowISO,
}: {
  people: ReportPersonData[];
  initialPersonId: string;
  initialRange: ReportRange;
  nowISO: string;
}) {
  const [personId, setPersonId] = useState(initialPersonId);
  const [range, setRange] = useState<ReportRange>(initialRange);
  const [busyMode, setBusyMode] = useState<"download" | "share" | null>(null);
  const [canShareFiles, setCanShareFiles] = useState(false);
  const [showAllDays, setShowAllDays] = useState(false);

  const { showToast } = useToast();

  useEffect(() => {
    try {
      if (typeof navigator !== "undefined" && typeof navigator.canShare === "function") {
        const probe = new File([new Uint8Array([37, 80, 68, 70])], "probe.pdf", {
          type: "application/pdf",
        });
        setCanShareFiles(navigator.canShare({ files: [probe] }));
      }
    } catch {
      setCanShareFiles(false);
    }
  }, []);

  const currentPerson =
    people.find((p) => p.id === personId) ?? people[0];

  const report = useMemo(() => {
    return buildComplianceReport({
      personId: currentPerson.id,
      personName: currentPerson.name,
      range,
      doses: currentPerson.doses,
      now: new Date(nowISO),
    });
  }, [currentPerson, range, nowISO]);

  async function fetchPdfBlob(): Promise<{ blob: Blob; filename: string } | null> {
    const qs = new URLSearchParams({
      personId: currentPerson.id,
      range,
    });
    const res = await fetch(`/api/report/pdf?${qs.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) {
      showToast("Chưa xuất được file PDF. Thử lại sau.");
      return null;
    }
    const blob = await res.blob();
    const fallback = `bao-cao-tuan-thu-${range === "week" ? "7ngay" : "30ngay"}.pdf`;
    const filename = parseFilename(res.headers.get("content-disposition"), fallback);
    return { blob, filename };
  }

  async function handleDownload() {
    setBusyMode("download");
    try {
      const result = await fetchPdfBlob();
      if (!result) return;
      const url = URL.createObjectURL(result.blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      showToast("Đã tải file báo cáo PDF.");
    } catch {
      showToast("Tải PDF thất bại. Kiểm tra mạng và thử lại.");
    } finally {
      setBusyMode(null);
    }
  }

  async function handleShare() {
    setBusyMode("share");
    try {
      const result = await fetchPdfBlob();
      if (!result) return;
      const file = new File([result.blob], result.filename, {
        type: "application/pdf",
      });
      await navigator.share({
        title: `Báo cáo tuân thủ — ${currentPerson.name}`,
        text: `${report.window.rangeLabel}. ${REPORT_DISCLAIMER}`,
        files: [file],
      });
    } catch (err) {
      // Người dùng tự hủy hộp thoại chia sẻ thì không báo lỗi.
      const name = err instanceof Error ? err.name : "";
      if (name !== "AbortError") {
        showToast("Không mở được chia sẻ. Hãy dùng nút Tải file PDF.");
      }
    } finally {
      setBusyMode(null);
    }
  }

  const { summary } = report;
  const visibleDays =
    range === "month" && !showAllDays ? report.days.slice(0, 7) : report.days;

  return (
    <div className={s.stack}>
      {/* Chọn người (chỉ hiện khi xem được >= 2 người) */}
      {people.length > 1 ? (
        <div className={s.chipRow} role="tablist" aria-label="Chọn người uống thuốc">
          {people.map((p) => {
            const on = p.id === currentPerson.id;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={on}
                className={on ? `${s.chip} ${s.chipOn}` : s.chip}
                onClick={() => {
                  setPersonId(p.id);
                  setShowAllDays(false);
                }}
              >
                {p.name}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Chuyển phạm vi Tháng / Tuần */}
      <div className={s.seg} role="tablist" aria-label="Phạm vi báo cáo">
        <button
          type="button"
          role="tab"
          aria-selected={range === "month"}
          className={range === "month" ? `${s.segBtn} ${s.segBtnOn}` : s.segBtn}
          onClick={() => {
            setRange("month");
            setShowAllDays(false);
          }}
        >
          Theo tháng (30 ngày)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={range === "week"}
          className={range === "week" ? `${s.segBtn} ${s.segBtnOn}` : s.segBtn}
          onClick={() => {
            setRange("week");
            setShowAllDays(false);
          }}
        >
          Theo tuần (7 ngày)
        </button>
      </div>

      {/* Khung tổng quan */}
      <div className={s.summaryCard}>
        <div className={s.summaryHead}>
          <div>
            <div className={s.personName}>{currentPerson.name}</div>
            <div className={s.rangeSub}>{report.window.rangeLabel}</div>
          </div>
          <span className={s.bigPct}>{formatNumber(summary.takenPct)}%</span>
        </div>

        <div className={s.statGrid}>
          <div className={`${s.statCell} ${s.statAccent}`}>
            <span className={s.statLbl}>Đã uống</span>
            <strong className={s.statVal}>
              {formatNumber(summary.taken)}/{formatNumber(summary.total)}
            </strong>
          </div>
          <div className={s.statCell}>
            <span className={s.statLbl}>Đúng giờ (±30&apos;)</span>
            <strong className={`${s.statVal} ${s.cOk}`}>
              {formatNumber(summary.onTime)}
            </strong>
          </div>
          <div className={s.statCell}>
            <span className={s.statLbl}>Trễ / Sớm</span>
            <strong className={`${s.statVal} ${s.cWarn}`}>
              {formatNumber(summary.late + summary.early)}
            </strong>
          </div>
          <div className={s.statCell}>
            <span className={s.statLbl}>Bỏ lỡ</span>
            <strong className={`${s.statVal} ${s.cBad}`}>
              {formatNumber(summary.missed)}
            </strong>
          </div>
        </div>

        <div className={s.barTrack} aria-hidden="true">
          {summary.total > 0 ? (
            <>
              <div
                className={s.barOk}
                style={{ width: `${(summary.onTime / summary.total) * 100}%` }}
              />
              <div
                className={s.barWarn}
                style={{
                  width: `${((summary.late + summary.early) / summary.total) * 100}%`,
                }}
              />
              <div
                className={s.barBad}
                style={{ width: `${(summary.missed / summary.total) * 100}%` }}
              />
            </>
          ) : null}
        </div>
        <div className={s.barLegend}>
          <span>Đúng giờ {formatNumber(summary.onTimePct)}%</span>
          <span>Trễ/Sớm {formatNumber(summary.lateEarlyPct)}%</span>
          <span>Bỏ lỡ {formatNumber(summary.missedPct)}%</span>
        </div>

        <div className={s.actions}>
          <Button
            variant="primary"
            onClick={handleDownload}
            disabled={busyMode !== null}
          >
            <Icon name="download" />
            {busyMode === "download" ? "Đang tạo PDF…" : "Tải báo cáo PDF"}
          </Button>
          {canShareFiles ? (
            <Button
              variant="secondary"
              onClick={handleShare}
              disabled={busyMode !== null}
            >
              <Icon name="share" />
              {busyMode === "share" ? "Đang chuẩn bị…" : "Chia sẻ / Gửi bác sĩ"}
            </Button>
          ) : null}
        </div>
      </div>

      {/* 1. Theo từng thuốc */}
      <div className={s.secTitle}>Theo từng thuốc</div>
      {report.meds.length === 0 ? (
        <p className={s.emptyNote}>
          Chưa có liều thuốc theo lịch nào được ghi nhận trong kỳ này.
        </p>
      ) : (
        <InsetGroup>
          {report.meds.map((m) => {
            const le = m.late + m.early;
            const detail = [
              `Đúng giờ ${formatNumber(m.onTime)}`,
              le > 0 ? `Trễ/Sớm ${formatNumber(le)}` : null,
              m.missed > 0 ? `Bỏ lỡ ${formatNumber(m.missed)}` : null,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <InsetRow
                key={m.medId}
                icon={<Icon name="pill" />}
                iconTone={m.missed > 0 ? "bad" : le > 0 ? "warn" : "acc"}
                title={
                  <span className={s.medTitle}>
                    <span>{m.name}</span>
                    {m.isCritical ? <Badge tone="late">Quan trọng</Badge> : null}
                  </span>
                }
                subtitle={
                  <span>
                    {m.meta ? `${m.meta} · ` : ""}
                    {detail}
                  </span>
                }
                trailing={
                  <Badge tone={m.missed > 0 ? "late" : le > 0 ? "due" : "ok"}>
                    {formatNumber(m.takenPct)}%
                  </Badge>
                }
              />
            );
          })}
        </InsetGroup>
      )}

      {/* 2. Theo từng ngày */}
      <div className={s.secTitle}>
        Theo từng ngày ({formatNumber(report.days.length)} ngày có ghi nhận)
      </div>
      {report.days.length === 0 ? (
        <p className={s.emptyNote}>Chưa có dữ liệu theo ngày trong kỳ này.</p>
      ) : (
        <>
          <InsetGroup>
            {visibleDays.map((d) => {
              const dotCls =
                d.missed > 0 ? s.dotBad : d.lateEarly > 0 ? s.dotWarn : s.dotOk;
              const subParts = [`Đúng giờ ${formatNumber(d.onTime)}`];
              if (d.lateEarly > 0) subParts.push(`Trễ/Sớm ${formatNumber(d.lateEarly)}`);
              if (d.missed > 0) subParts.push(`Bỏ lỡ ${formatNumber(d.missed)}`);
              return (
                <InsetRow
                  key={d.sortKey}
                  leading={<span className={`${s.dot} ${dotCls}`} aria-hidden="true" />}
                  title={d.dateKey}
                  subtitle={subParts.join(" · ")}
                  trailing={
                    <span className={s.dayRatio}>
                      {formatNumber(d.done)}/{formatNumber(d.total)}
                    </span>
                  }
                />
              );
            })}
          </InsetGroup>
          {range === "month" && report.days.length > 7 ? (
            <Button
              variant="secondary"
              onClick={() => setShowAllDays((v) => !v)}
            >
              {showAllDays
                ? "Thu gọn (7 ngày gần nhất)"
                : `Xem đủ ${formatNumber(report.days.length)} ngày`}
            </Button>
          ) : null}
        </>
      )}

      {/* 3. Các liều bỏ lỡ / trễ cần lưu ý (khi có) */}
      {report.exceptions.length > 0 ? (
        <>
          <div className={s.secTitle}>
            Liều bỏ lỡ hoặc trễ ({formatNumber(report.exceptions.length)})
          </div>
          <InsetGroup>
            {report.exceptions.slice(0, 12).map((e) => (
              <InsetRow
                key={e.id}
                icon={<Icon name={e.kind === "bad" ? "alert" : "clock"} />}
                iconTone={e.kind === "bad" ? "bad" : "warn"}
                title={e.medName}
                subtitle={`${e.dateLabel} · lịch ${e.schedTime}${e.takenTime !== "—" ? ` → uống ${e.takenTime}` : ""}`}
                trailing={
                  <Badge tone={e.kind === "bad" ? "late" : "due"}>
                    {e.statusLabel}
                  </Badge>
                }
              />
            ))}
          </InsetGroup>
          {report.exceptions.length > 12 ? (
            <p className={s.moreNote}>
              Còn {formatNumber(report.exceptions.length - 12)} liều khác — hiển thị đầy đủ trong file PDF.
            </p>
          ) : null}
        </>
      ) : null}

      {/* 4. Thuốc dùng khi cần (M2, tách riêng) */}
      {report.prn.length > 0 ? (
        <>
          <div className={s.secTitle}>
            Thuốc dùng khi cần ({formatNumber(report.prn.length)} lần)
          </div>
          <InsetGroup>
            {report.prn.map((p) => (
              <InsetRow
                key={p.id}
                icon={<Icon name="pill" />}
                iconTone="mute"
                title={`${p.medName} · ${p.doseText}`}
                subtitle={
                  p.note !== "—" ? `${p.takenLabel} · ${p.note}` : p.takenLabel
                }
                trailing={<Badge tone="mute">Khi cần</Badge>}
              />
            ))}
          </InsetGroup>
        </>
      ) : null}

      {/* Tuyên bố bắt buộc */}
      <p className={s.disclaimer}>
        <Icon name="info" />
        <span>
          <strong>{REPORT_DISCLAIMER}</strong> {REPORT_DISCLAIMER_SUB}
        </span>
      </p>
    </div>
  );
}
