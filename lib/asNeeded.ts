// Logic kiểm tra an toàn cho M2: thuốc dùng khi cần (C3) và cảnh báo khoảng cách tối thiểu (C8).
// Chỉ tính toán số học thuần theo mốc admin đã nhập (theo bác sĩ/dược sĩ) — KHÔNG tư vấn hay tự tính liều.

import { formatDate } from "./format";

export interface DoseSafetyCheck {
  /** Số lần đã uống trong cùng ngày (theo UTC+7 Asia/Ho_Chi_Minh). */
  countToday: number;
  /** Thời điểm uống gần nhất trước (hoặc sát) mốc đang xét. */
  lastTakenISO: string | null;
  /** Số phút chênh lệch với lần uống gần nhất (làm tròn xuống). */
  minutesSinceLast: number | null;
  /** True nếu số lần trong ngày >= maxPerDay. */
  overMax: boolean;
  /** True nếu tồn tại lần uống cách < minIntervalMinutes. */
  tooSoon: boolean;
  /** Mốc thời gian kế tiếp đủ khoảng cách tối thiểu (chỉ khi tooSoon = true). */
  nextAllowedAtISO: string | null;
}

/**
 * Kiểm tra xem ghi nhận một lần uống tại `candidateISO` có vượt mốc `maxPerDay`
 * (trong cùng ngày giờ VN) hoặc chưa đủ `minIntervalMinutes` so với các lần đã uống không.
 */
export function checkDoseSafety({
  takenTimestampsISO,
  candidateISO,
  maxPerDay,
  minIntervalMinutes,
}: {
  takenTimestampsISO: string[];
  candidateISO: string;
  maxPerDay: number | null | undefined;
  minIntervalMinutes: number | null | undefined;
}): DoseSafetyCheck {
  const candMs = Date.parse(candidateISO);
  const candDay = formatDate(candidateISO); // DD/MM/YYYY theo Asia/Ho_Chi_Minh

  let countToday = 0;
  let nearestMs: number | null = null;
  let nearestAbsDiffMin: number | null = null;
  let latestBeforeMs: number | null = null;

  for (const iso of takenTimestampsISO) {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) continue;
    if (formatDate(iso) === candDay) countToday++;

    const absDiffMin = Math.abs(candMs - ms) / 60000;
    if (nearestAbsDiffMin === null || absDiffMin < nearestAbsDiffMin) {
      nearestAbsDiffMin = absDiffMin;
      nearestMs = ms;
    }
    if (ms <= candMs && (latestBeforeMs === null || ms > latestBeforeMs)) {
      latestBeforeMs = ms;
    }
  }

  const overMax = maxPerDay != null && maxPerDay > 0 && countToday >= maxPerDay;
  const tooSoon =
    minIntervalMinutes != null &&
    minIntervalMinutes > 0 &&
    nearestAbsDiffMin !== null &&
    nearestAbsDiffMin < minIntervalMinutes;

  const refMs = latestBeforeMs ?? nearestMs;
  const nextAllowedAtISO =
    tooSoon && minIntervalMinutes != null && refMs != null
      ? new Date(refMs + minIntervalMinutes * 60000).toISOString()
      : null;

  return {
    countToday,
    lastTakenISO: refMs != null ? new Date(refMs).toISOString() : null,
    minutesSinceLast:
      nearestAbsDiffMin != null ? Math.floor(nearestAbsDiffMin) : null,
    overMax,
    tooSoon,
    nextAllowedAtISO,
  };
}

/**
 * C8 (thuốc có lịch): kiểm tra các liều sắp xác nhận có thuốc nào đặt `min_interval_minutes`
 * mà vừa uống gần đây chưa đủ khoảng cách không. Trả về danh sách cảnh báo (không chặn).
 */
export interface IntervalWarning {
  medId: string;
  medName: string;
  minIntervalMinutes: number;
  lastTakenISO: string;
  minutesSinceLast: number;
  nextAllowedAtISO: string;
}

export function findScheduledIntervalWarnings({
  pendingMeds,
  recentTakenByMed,
  candidateISO,
}: {
  pendingMeds: { id: string; name: string; minIntervalMinutes: number | null | undefined }[];
  recentTakenByMed: Record<string, string[]>;
  candidateISO: string;
}): IntervalWarning[] {
  const warnings: IntervalWarning[] = [];
  const seen = new Set<string>();
  for (const m of pendingMeds) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    if (m.minIntervalMinutes == null || m.minIntervalMinutes <= 0) continue;
    const taken = recentTakenByMed[m.id] ?? [];
    if (!taken.length) continue;
    const res = checkDoseSafety({
      takenTimestampsISO: taken,
      candidateISO,
      maxPerDay: null,
      minIntervalMinutes: m.minIntervalMinutes,
    });
    if (res.tooSoon && res.lastTakenISO && res.nextAllowedAtISO && res.minutesSinceLast != null) {
      warnings.push({
        medId: m.id,
        medName: m.name,
        minIntervalMinutes: m.minIntervalMinutes,
        lastTakenISO: res.lastTakenISO,
        minutesSinceLast: res.minutesSinceLast,
        nextAllowedAtISO: res.nextAllowedAtISO,
      });
    }
  }
  return warnings;
}
