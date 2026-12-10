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
}

export interface DoseEvent {
  id: string;
  scheduled_at: string;
  status: "scheduled" | "taken" | "skipped" | "missed";
  taken_at: string | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
  medication: MedInfo;
}
