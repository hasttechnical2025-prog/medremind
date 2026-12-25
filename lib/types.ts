// Kiểu dữ liệu dùng chung cho tầng dữ liệu và giao diện.

export type Role = "admin" | "user" | "follower";

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  active: boolean;
  large_text: boolean;
  onboarded_at: string | null;
}

export interface Person {
  id: string;
  display_name: string;
}

export interface MedInfo {
  id: string;
  name: string;
  dose_text: string;
  appearance: string | null;
  is_critical: boolean;
  missed_dose_note: string | null;
  as_needed?: boolean;
  min_interval_minutes?: number | null;
}

export interface DoseEvent {
  id: string;
  schedule_id?: string | null;
  scheduled_at: string;
  status: "scheduled" | "taken" | "skipped" | "missed";
  taken_at: string | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
  override_reason?: string | null;
  medication: MedInfo;
}

/** Thuốc dùng khi cần (as_needed = true) hiển thị ở tab Hôm nay kèm lịch sử uống gần đây. */
export interface AsNeededMed {
  id: string;
  person_id: string;
  name: string;
  dose_text: string;
  appearance: string | null;
  is_critical: boolean;
  max_per_day: number | null;
  min_interval_minutes: number | null;
  unit: string;
  stock_qty: number | null;
  /** Các mốc ISO đã uống trong ~48h gần nhất (đủ tính số lần hôm nay UTC+7 và khoảng cách tối thiểu). */
  recent_taken: string[];
}

// ===== Pha 2: quản trị =====

export type Instructions =
  | "before_meal"
  | "after_meal"
  | "with_meal"
  | "empty_stomach";

export interface Schedule {
  id: string;
  time_of_day: string; // "HH:mm:ss" từ DB
  days_of_week: number[]; // ISO 1..7
  active: boolean;
}

export interface Medication {
  id: string;
  person_id: string;
  prescription_id: string | null;
  name: string;
  dose_text: string;
  dose_qty: number;
  instructions: Instructions | null;
  appearance: string | null;
  missed_dose_note: string | null;
  is_critical: boolean;
  as_needed: boolean;
  max_per_day: number | null;
  min_interval_minutes: number | null;
  notes: string | null;
  stock_qty: number | null;
  unit: string; // đơn vị tồn kho: viên/ống/ml/gói… (mặc định "viên")
  low_stock_days: number; // ngưỡng "sắp hết" theo số ngày đủ dùng
  start_date: string; // YYYY-MM-DD
  end_date: string | null;
  until_empty: boolean; // true = uống đến khi hết hộp/đơn, không nhắc mua thêm
  active: boolean;
  schedules?: Schedule[];
}

export interface Prescription {
  id: string;
  person_id: string;
  title: string;
  issued_on: string; // YYYY-MM-DD
  issuer: string | null;
  notes: string | null;
  active: boolean;
}

export interface Settings {
  repeat_minutes: number;
  max_repeats: number;
  alert_after_minutes: number;
  critical_alert_after_minutes: number;
  missed_after_minutes: number;
  confirm_window_hours: number;
}

/** Một dòng trong danh sách tài khoản (admin). */
export interface AccountRow {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  active: boolean;
  owns: { id: string; display_name: string }[]; // người dùng thuốc do tài khoản này làm chủ
  views: { id: string; display_name: string }[]; // người mà follower này được xem
}

/** Một tài khoản đăng nhập gắn với người uống thuốc (chủ xác nhận hoặc người theo dõi). */
export interface CareAccount {
  id: string;
  username: string;
  display_name: string;
  active: boolean;
  role: Role;
}

/** Một dòng ở màn hub "Người uống thuốc": tên + số thuốc + ai lo. */
export interface PersonOverview {
  id: string;
  display_name: string;
  med_count: number;
  owner: CareAccount | null; // tài khoản xác nhận (tự đăng nhập / người nhà)
  follower_count: number;
}

/** Chi tiết "Ai lo thuốc cho X": chủ xác nhận + danh sách người theo dõi. */
export interface PersonCare {
  owner: CareAccount | null;
  followers: CareAccount[];
}

export interface SchemaStatus {
  applied: string | null; // phiên bản migration mới nhất đã chạy
  expected: string; // EXPECTED_SCHEMA_VERSION
  behind: boolean; // applied < expected
}

/** Tùy chọn kênh thông báo của người đang đăng nhập (tab Tài khoản, Pha 3 + M3). */
export interface NotifyPrefs {
  notify_push: boolean;
  notify_telegram: boolean;
  notify_critical_admin: boolean;
  telegram_connected: boolean; // true khi đã gán telegram_chat_id
}
