"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth";

export type SettingsState = { error: string | null; ok: boolean };

function readInt(fd: FormData, key: string, min: number, max: number): number | null {
  const n = Number(fd.get(key));
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return Math.floor(n);
}

/** Cài đặt nhắc (admin). Ghi trực tiếp mr_settings (RLS cho admin ghi). */
export async function updateSettings(
  _prev: SettingsState,
  fd: FormData,
): Promise<SettingsState> {
  const { admin } = await assertAdmin();

  const repeat = readInt(fd, "repeat_minutes", 1, 240);
  const maxR = readInt(fd, "max_repeats", 0, 10);
  const alert = readInt(fd, "alert_after_minutes", 1, 720);
  const critical = readInt(fd, "critical_alert_after_minutes", 1, 720);
  const missed = readInt(fd, "missed_after_minutes", 5, 1440);
  if (repeat == null || maxR == null || alert == null || critical == null || missed == null) {
    return { error: "Giá trị không hợp lệ.", ok: false };
  }

  const { error } = await admin
    .from("mr_settings")
    .update({
      repeat_minutes: repeat,
      max_repeats: maxR,
      alert_after_minutes: alert,
      critical_alert_after_minutes: critical,
      missed_after_minutes: missed,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true);
  if (error) return { error: "Lưu cài đặt thất bại.", ok: false };

  revalidatePath("/account");
  return { error: null, ok: true };
}
