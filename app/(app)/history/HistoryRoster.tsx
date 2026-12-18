"use client";

import { useMemo, useState } from "react";
import type { DoseEvent } from "@/lib/types";
import {
  adherenceBadge,
  adherenceSummary,
  type BadgeKind,
  type HistoryLevel,
  type HistorySummary,
} from "@/lib/doseStatus";
import {
  formatDate,
  formatLongDate,
  formatNumber,
  formatTime,
} from "@/lib/format";
import Icon from "../Icon";
import {
  Avatar,
  Badge,
  Button,
  InsetGroup,
  InsetRow,
  SlideView,
  type AvatarTone,
  type BadgeTone,
  type IconBoxTone,
} from "../ui";
import HistoryActionSheet from "./HistoryActionSheet";
import s from "./history.module.css";

export type HistoryPerson = { id: string; name: string; doses: DoseEvent[] };

const WINDOW_DAYS = 30;

const TONE: Record<
  HistoryLevel,
  { color: string; sub: string; ava: AvatarTone }
> = {
  bad: { color: "var(--bad)", sub: "var(--bad)", ava: "bad" },
  warn: { color: "var(--warn)", sub: "var(--warn)", ava: "warn" },
  ok: { color: "var(--acc)", sub: "var(--mute)", ava: "acc" },
  none: { color: "var(--sec-bd)", sub: "var(--mute)", ava: "mute" },
};
const RANK: Record<HistoryLevel, number> = { bad: 0, warn: 1, ok: 2, none: 3 };

function mapBadgeTone(kind: BadgeKind): BadgeTone {
  if (kind === "ok") return "ok";
  if (kind === "bad") return "late";
  if (kind === "late" || kind === "due") return "due";
  return "mute";
}

function mapIconTone(kind: BadgeKind): IconBoxTone {
  if (kind === "ok") return "acc";
  if (kind === "bad") return "bad";
  if (kind === "late" || kind === "due") return "warn";
  return "mute";
}

type DateGroup = { key: string; header: string; rows: DoseEvent[] };

function groupByDate(doses: DoseEvent[], todayKey: string): DateGroup[] {
  const groups: DateGroup[] = [];
  for (const r of doses) {
    const key = formatDate(r.scheduled_at);
    let g = groups.find((x) => x.key === key);
    if (!g) {
      const header =
        key === todayKey ? `Hôm nay · ${key}` : formatLongDate(r.scheduled_at);
      g = { key, header, rows: [] };
      groups.push(g);
    }
    g.rows.push(r);
  }
  return groups;
}

// Tóm tắt một ngày cho thanh tiêu đề dính đỉnh: chỉ ĐẾM (không phán xét y khoa).
function dayMini(rows: DoseEvent[]): string {
  let ok = 0;
  let late = 0;
  let early = 0;
  let missed = 0;
  for (const d of rows) {
    const k = adherenceBadge(d.status, d.scheduled_at, d.taken_at).kind;
    if (k === "bad") missed++;
    else if (k === "late") late++;
    else if (k === "due") early++;
    else if (k === "ok") ok++;
  }
  const total = ok + late + early + missed;
  const parts: string[] = [];
  if (missed > 0) parts.push(`Bỏ lỡ ${formatNumber(missed)}`);
  if (late > 0) parts.push(`Trễ ${formatNumber(late)}`);
  if (early > 0) parts.push(`Sớm ${formatNumber(early)}`);
  return `${formatNumber(total)} liều · ${parts.length ? parts.join(" · ") : "Đúng giờ"}`;
}

function PersonHistoryBody({
  personId,
  personName,
  doses,
  recent,
  hasOlder,
  summary,
  todayKey,
  isAdmin,
  showAll,
  inRootTab,
  onToggleAll,
  onSelectDose,
}: {
  personId: string;
  personName: string;
  doses: DoseEvent[];
  recent: DoseEvent[];
  hasOlder: boolean;
  summary: HistorySummary;
  todayKey: string;
  isAdmin: boolean;
  showAll: boolean;
  inRootTab: boolean;
  onToggleAll: () => void;
  onSelectDose: (dose: DoseEvent) => void;
}) {
  const shown = showAll ? doses : recent;
  const groups = useMemo(() => groupByDate(shown, todayKey), [shown, todayKey]);

  return (
    <div className={s.stack}>
      <div className={s.sumCard}>
        <div className={s.sumLeft}>
          <div className={s.sumTitle}>
            {inRootTab ? `${personName} · ` : ""}
            {formatNumber(WINDOW_DAYS)} ngày gần nhất
          </div>
          <div className={s.sumSub}>{summary.label}</div>
        </div>
        <span className={s.sumCount}>{formatNumber(summary.total)} lần</span>
      </div>

      <InsetGroup>
        <InsetRow
          href={`/history/report?p=${personId}`}
          prefetch
          icon={<Icon name="rx" />}
          iconTone="acc"
          title="Báo cáo tuân thủ (PDF)"
          subtitle="Xem tỉ lệ tuần / tháng và tải PDF tái khám"
          chevron
        />
      </InsetGroup>

      {groups.length === 0 ? (
        <p className={s.emptyNote}>
          {hasOlder
            ? `Không có lần nào trong ${formatNumber(WINDOW_DAYS)} ngày gần đây.`
            : "Chưa có lần uống nào được ghi nhận."}
        </p>
      ) : (
        groups.map((g) => (
          <section key={g.key} className={s.dateSection}>
            <div
              className={
                inRootTab ? `${s.dateSticky} ${s.dateStickyRoot}` : s.dateSticky
              }
            >
              <span className={s.dateLbl}>{g.header}</span>
              <span className={s.dateMini}>{dayMini(g.rows)}</span>
            </div>

            <InsetGroup>
              {g.rows.map((d) => {
                const isPrn = Boolean(d.medication?.as_needed);
                const hasOverride = Boolean(d.override_reason?.trim());
                const badge = adherenceBadge(d.status, d.scheduled_at, d.taken_at);
                const badgeLabel = hasOverride
                  ? "Ghi đè"
                  : isPrn
                    ? "Khi cần"
                    : badge.label;
                const badgeTone: BadgeTone = hasOverride
                  ? "late"
                  : isPrn
                    ? "mute"
                    : mapBadgeTone(badge.kind);
                const icoName = hasOverride
                  ? "alert"
                  : isPrn
                    ? "pill"
                    : badge.kind === "ok"
                      ? "check"
                      : badge.kind === "bad"
                        ? "alert"
                        : "clock";
                const iconTone: IconBoxTone = hasOverride
                  ? "warn"
                  : isPrn
                    ? "acc"
                    : mapIconTone(badge.kind);
                const canAdmin =
                  isAdmin && (d.status === "taken" || d.status === "missed");
                const sub = isPrn
                  ? `Uống lúc ${formatTime(d.taken_at ?? d.scheduled_at)}${
                      hasOverride
                        ? ` · Lý do: ${d.override_reason}`
                        : " · Dùng khi cần"
                    }`
                  : d.taken_at
                    ? `Uống lúc ${formatTime(d.taken_at)} · lịch ${formatTime(d.scheduled_at)}`
                    : `Lịch ${formatTime(d.scheduled_at)}`;

                return (
                  <InsetRow
                    key={d.id}
                    icon={<Icon name={icoName} />}
                    iconTone={iconTone}
                    title={d.medication.name}
                    subtitle={sub}
                    trailing={
                      <>
                        <Badge tone={badgeTone}>{badgeLabel}</Badge>
                        {canAdmin ? (
                          <span className={s.moreIcon} aria-hidden="true">
                            <Icon name="more" />
                          </span>
                        ) : null}
                      </>
                    }
                    onClick={canAdmin ? () => onSelectDose(d) : undefined}
                    aria-label={
                      canAdmin
                        ? `Thao tác với ${d.medication.name}, ${badgeLabel}`
                        : undefined
                    }
                  />
                );
              })}
            </InsetGroup>
          </section>
        ))
      )}

      {hasOlder ? (
        <Button variant="secondary" onClick={onToggleAll}>
          {showAll
            ? `Thu gọn (${formatNumber(WINDOW_DAYS)} ngày gần đây)`
            : `Xem toàn bộ (${formatNumber(doses.length)} lần)`}
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Tab Lịch sử chuẩn App Native (UIDesignSpec §4, §5):
 * - 1 người: vào thẳng chi tiết lịch sử theo ngày (sticky date header + InsetGroup).
 * - Nhiều người: danh sách người dạng thẻ phẳng (InsetGroup, không chip tràn ngang)
 *   -> bấm người trượt ngang 0ms qua SlideView.
 * - Admin bấm dòng liều -> mở Bottom Sheet sửa giờ / gỡ xác nhận / gửi lại nhắc.
 */
export default function HistoryRoster({
  people,
  isAdmin,
}: {
  people: HistoryPerson[];
  isAdmin: boolean;
}) {
  const now = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => formatDate(now), [now]);

  const rows = useMemo(() => {
    const startMs = now.getTime() - WINDOW_DAYS * 86400000;
    return people
      .map((p) => {
        const recent = p.doses.filter(
          (d) => new Date(d.scheduled_at).getTime() >= startMs,
        );
        return {
          ...p,
          summary: adherenceSummary(p.doses, now, WINDOW_DAYS),
          recent,
          hasOlder: p.doses.length > recent.length,
        };
      })
      .sort((a, b) => RANK[a.summary.level] - RANK[b.summary.level]);
  }, [people, now]);

  const [activePersonId, setActivePersonId] = useState<string | null>(null);
  const [allIds, setAllIds] = useState<Set<string>>(() => new Set());
  const [selectedDose, setSelectedDose] = useState<{
    dose: DoseEvent;
    personName: string;
  } | null>(null);

  function toggleAll(personId: string) {
    setAllIds((prev) => {
      const next = new Set(prev);
      if (next.has(personId)) next.delete(personId);
      else next.add(personId);
      return next;
    });
  }

  // Chế độ 1 người: vào thẳng chi tiết lịch sử, đồng bộ với tab Hôm nay.
  if (rows.length === 1) {
    const only = rows[0];
    return (
      <>
        <PersonHistoryBody
          personId={only.id}
          personName={only.name}
          doses={only.doses}
          recent={only.recent}
          hasOlder={only.hasOlder}
          summary={only.summary}
          todayKey={todayKey}
          isAdmin={isAdmin}
          showAll={allIds.has(only.id)}
          inRootTab
          onToggleAll={() => toggleAll(only.id)}
          onSelectDose={(dose) =>
            setSelectedDose({ dose, personName: only.name })
          }
        />
        <HistoryActionSheet
          dose={selectedDose?.dose ?? null}
          personName={selectedDose?.personName ?? ""}
          onClose={() => setSelectedDose(null)}
        />
      </>
    );
  }

  const activeRow = activePersonId
    ? rows.find((r) => r.id === activePersonId) ?? null
    : null;

  return (
    <div className={s.stack}>
      <InsetGroup>
        <InsetRow
          href="/history/report"
          prefetch
          icon={<Icon name="rx" />}
          iconTone="acc"
          title="Báo cáo tuân thủ (PDF)"
          subtitle="Tóm tắt tuần / tháng mang đi tái khám"
          chevron
        />
      </InsetGroup>

      <div className={s.secTitle}>Theo từng người</div>

      <InsetGroup>
        {rows.map((r) => {
          const tone = TONE[r.summary.level];
          return (
            <InsetRow
              key={r.id}
              statusColor={tone.color}
              leading={<Avatar name={r.name} tone={tone.ava} />}
              title={r.name}
              subtitle={
                <span style={{ color: tone.sub }}>{r.summary.label}</span>
              }
              trailing={
                r.doses.length > 0 ? (
                  <span className={s.totalLabel}>
                    {formatNumber(r.doses.length)} lần
                  </span>
                ) : null
              }
              chevron
              onClick={() => setActivePersonId(r.id)}
            />
          );
        })}
      </InsetGroup>

      <SlideView
        open={activeRow != null}
        onClose={() => setActivePersonId(null)}
        backLabel="Lịch sử"
        title={activeRow?.name ?? ""}
      >
        {activeRow ? (
          <PersonHistoryBody
            personId={activeRow.id}
            personName={activeRow.name}
            doses={activeRow.doses}
            recent={activeRow.recent}
            hasOlder={activeRow.hasOlder}
            summary={activeRow.summary}
            todayKey={todayKey}
            isAdmin={isAdmin}
            showAll={allIds.has(activeRow.id)}
            inRootTab={false}
            onToggleAll={() => toggleAll(activeRow.id)}
            onSelectDose={(dose) =>
              setSelectedDose({ dose, personName: activeRow.name })
            }
          />
        ) : null}
      </SlideView>

      <HistoryActionSheet
        dose={selectedDose?.dose ?? null}
        personName={selectedDose?.personName ?? ""}
        onClose={() => setSelectedDose(null)}
      />
    </div>
  );
}
