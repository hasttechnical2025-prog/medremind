import type { SupabaseClient } from "@supabase/supabase-js";
import type { Settings, SchemaStatus } from "@/lib/types";
import { EXPECTED_SCHEMA_VERSION } from "@/lib/schema";

export async function getSettings(
  supabase: SupabaseClient,
): Promise<Settings | null> {
  const { data } = await supabase
    .from("mr_settings")
    .select(
      "repeat_minutes, max_repeats, alert_after_minutes, critical_alert_after_minutes, missed_after_minutes, confirm_window_hours",
    )
    .maybeSingle();
  return (data as Settings | null) ?? null;
}

/** So phiên bản migration đã chạy (mr_schema_log) với phiên bản app mong đợi. */
export async function getSchemaStatus(
  supabase: SupabaseClient,
): Promise<SchemaStatus> {
  const { data } = await supabase
    .from("mr_schema_log")
    .select("version")
    .order("version", { ascending: false })
    .limit(1);
  const applied = (data as { version: string }[] | null)?.[0]?.version ?? null;
  const expected = EXPECTED_SCHEMA_VERSION;
  const behind = applied === null || applied < expected;
  return { applied, expected, behind };
}
