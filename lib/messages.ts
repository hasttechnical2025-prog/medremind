// Nội dung thông báo đẩy và tin Telegram (cố định theo docs/02-UX-UI mục "Nội dung...").
// Mọi giờ/số đi qua lib/format.ts (CLAUDE.md: cấm tự ghép chuỗi ngày/số ở nơi khác).
import { formatTime, formatNumber } from "./format";
import { escapeHtml } from "./telegram";

export interface MedLine {
  name: string;
  dose_text: string;
}

/** Payload JSON gửi xuống service worker (public/sw.js đọc {title, body, tag, url}). */
export interface PushPayload {
  title: string;
  body: string;
  tag: string;
  url: string;
}

const MAX_LINES = 4;

/** Danh sách thuốc cho thân thông báo đẩy: tối đa 4 dòng rồi "và n loại khác". */
function medBodyLines(meds: MedLine[]): string {
  const shown = meds.slice(0, MAX_LINES).map((m) => `${m.name}, ${m.dose_text}`);
  const rest = meds.length - MAX_LINES;
  if (rest > 0) shown.push(`và ${formatNumber(rest)} loại khác`);
  return shown.join("\n");
}

/** tag theo (người, khung giờ): nhắc lại THAY THẾ thông báo cũ thay vì chồng (renotify). */
export function slotTag(personId: string, scheduledAtISO: string): string {
  return `slot-${personId}-${scheduledAtISO}`;
}

export interface ReminderGroup {
  personId: string;
  personName: string;
  ownerHasMultiplePeople: boolean;
  scheduledAtISO: string;
  reminderNo: number; // reminder_count sau khi tăng: 1 = nhắc lần đầu, >1 = nhắc lại
  maxRepeats: number; // mr_settings.max_repeats
  meds: MedLine[];
}

/** Thông báo đẩy cho nhắc uống thuốc (gửi tới tài khoản chủ của người đó). */
export function reminderPush(g: ReminderGroup): PushPayload {
  const hhmm = formatTime(g.scheduledAtISO);
  const tag = slotTag(g.personId, g.scheduledAtISO);
  const url = "/";
  if (g.reminderNo <= 1) {
    const base = `${hhmm} · Đến giờ uống thuốc`;
    const title = g.ownerHasMultiplePeople ? `${g.personName}: ${base}` : base;
    return { title, body: medBodyLines(g.meds), tag, url };
  }
  const n = g.reminderNo - 1;
  const base = `Nhắc lại (${formatNumber(n)}/${formatNumber(g.maxRepeats)}) · ${hhmm}`;
  const title = g.ownerHasMultiplePeople ? `${g.personName}: ${base}` : base;
  return { title, body: medBodyLines(g.meds), tag, url };
}

/** Tin Telegram cho nhắc uống thuốc (HTML đã escape). */
export function reminderTelegram(g: ReminderGroup): string {
  const hhmm = formatTime(g.scheduledAtISO);
  const who = g.ownerHasMultiplePeople ? `${escapeHtml(g.personName)}: ` : "";
  const lines = g.meds.map((m) => `• ${escapeHtml(m.name)}, ${escapeHtml(m.dose_text)}`);
  if (g.reminderNo <= 1) {
    return [
      `<b>${who}${hhmm} · Đến giờ uống thuốc</b>`,
      ...lines,
      "Mở app để xác nhận khi bạn đã uống.",
    ].join("\n");
  }
  const n = g.reminderNo - 1;
  return [
    `<b>${who}Nhắc lại (${formatNumber(n)}/${formatNumber(g.maxRepeats)}) · ${hhmm}</b>`,
    ...lines,
  ].join("\n");
}

export interface FollowerMedLine {
  name: string;
  is_critical: boolean;
}

export interface FollowerGroup {
  personName: string;
  scheduledAtISO: string;
  overdueMinutes: number;
  meds: FollowerMedLine[];
}

function hasCritical(meds: FollowerMedLine[]): boolean {
  return meds.some((m) => m.is_critical);
}

/** Thông báo đẩy báo người theo dõi. */
export function followerPush(g: FollowerGroup): PushPayload {
  const hhmm = formatTime(g.scheduledAtISO);
  const k = formatNumber(g.meds.length);
  const crit = hasCritical(g.meds) ? " Có thuốc quan trọng." : "";
  return {
    title: `Cần để ý · ${g.personName}`,
    body: `Chưa xác nhận ${k} loại thuốc lúc ${hhmm}.${crit}`,
    tag: `alert-${g.scheduledAtISO}-${g.personName}`,
    url: "/",
  };
}

/** Tin Telegram báo người theo dõi (HTML đã escape). */
export function followerTelegram(g: FollowerGroup): string {
  const hhmm = formatTime(g.scheduledAtISO);
  const k = formatNumber(g.meds.length);
  const m = formatNumber(g.overdueMinutes);
  const crit = hasCritical(g.meds) ? " Có thuốc quan trọng." : "";
  const lines = g.meds.map(
    (x) => `• ${escapeHtml(x.name)}${x.is_critical ? " (quan trọng)" : ""}`,
  );
  return [
    `<b>Cần để ý · ${escapeHtml(g.personName)} chưa xác nhận ${k} loại thuốc lúc ${hhmm}</b> (đã quá ${m} phút).${crit}`,
    ...lines,
  ].join("\n");
}

export interface AdminCriticalGroup {
  personName: string;
  scheduledAtISO: string;
  overdueMinutes: number;
  medNames: string[];
}

/** Thông báo đẩy cảnh báo admin khi có thuốc quan trọng quá giờ chưa xác nhận (M3). */
export function adminCriticalPush(g: AdminCriticalGroup): PushPayload {
  const hhmm = formatTime(g.scheduledAtISO);
  const k = formatNumber(g.medNames.length);
  const m = formatNumber(g.overdueMinutes);
  return {
    title: `Thuốc quan trọng chưa uống · ${g.personName}`,
    body: `Chưa xác nhận ${k} thuốc quan trọng lúc ${hhmm} (đã quá ${m} phút).`,
    tag: `admin-crit-${g.scheduledAtISO}-${g.personName}`,
    url: "/",
  };
}

/** Tin Telegram cảnh báo admin thuốc quan trọng chưa uống (HTML đã escape, M3). */
export function adminCriticalTelegram(g: AdminCriticalGroup): string {
  const hhmm = formatTime(g.scheduledAtISO);
  const k = formatNumber(g.medNames.length);
  const m = formatNumber(g.overdueMinutes);
  const lines = g.medNames.map((name) => `• ${escapeHtml(name)} (quan trọng)`);
  return [
    `<b>Thuốc quan trọng chưa uống · ${escapeHtml(g.personName)}</b>`,
    `Chưa xác nhận ${k} thuốc quan trọng lúc ${hhmm} (đã quá ${m} phút).`,
    ...lines,
  ].join("\n");
}

export interface LowStockItem {
  medId: string;
  medName: string;
  personName: string;
  stockQty: number;
  unit: string;
  daysLeft: number;
}

/** Thân câu nhắc mua: "Amlodipin 5mg của Minh Anh còn 4 viên (đủ ~2 ngày). Nên mua thêm." */
function lowStockBody(x: LowStockItem): string {
  return `${x.medName} của ${x.personName} còn ${formatNumber(x.stockQty)} ${x.unit} (đủ ~${formatNumber(x.daysLeft)} ngày). Nên mua thêm.`;
}

/** Thông báo đẩy nhắc mua (gửi admin). tag theo thuốc: nhắc lại thay thế, không chồng. */
export function lowStockPush(x: LowStockItem): PushPayload {
  return {
    title: "Sắp hết thuốc",
    body: lowStockBody(x),
    tag: `lowstock-${x.medId}`,
    url: "/meds/stock",
  };
}

/** Tin Telegram nhắc mua (HTML đã escape). */
export function lowStockTelegram(x: LowStockItem): string {
  return [
    "<b>Sắp hết thuốc</b>",
    `${escapeHtml(x.medName)} của ${escapeHtml(x.personName)} còn ${formatNumber(x.stockQty)} ${escapeHtml(x.unit)} (đủ ~${formatNumber(x.daysLeft)} ngày). Nên mua thêm.`,
  ].join("\n");
}

/** Thông báo thử (nút "Gửi thử thông báo"). */
export function testPush(): PushPayload {
  return {
    title: "Thông báo thử",
    body: "Thông báo hoạt động bình thường.",
    tag: "test",
    url: "/",
  };
}
