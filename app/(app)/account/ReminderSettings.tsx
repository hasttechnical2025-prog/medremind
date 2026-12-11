"use client";

import { useActionState } from "react";
import { updateSettings, type SettingsState } from "./settings-actions";
import type { Settings } from "@/lib/types";
import Icon from "../Icon";
import styles from "../ui.module.css";

const FIELDS: { key: keyof Settings; label: string }[] = [
  { key: "repeat_minutes", label: "Nhắc lại sau (phút)" },
  { key: "max_repeats", label: "Số lần nhắc lại tối đa" },
  { key: "alert_after_minutes", label: "Báo người theo dõi sau (phút)" },
  { key: "critical_alert_after_minutes", label: "Báo sớm cho thuốc quan trọng sau (phút)" },
  { key: "missed_after_minutes", label: "Đánh dấu bỏ lỡ sau (phút)" },
];

export default function ReminderSettings({ settings }: { settings: Settings }) {
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(
    updateSettings,
    { error: null, ok: false },
  );

  return (
    <form action={formAction} className={styles.form}>
      {FIELDS.map((f) => (
        <label key={f.key} className={styles.trow}>
          <span>{f.label}</span>
          <input
            className={styles.inp}
            type="number"
            name={f.key}
            min={0}
            defaultValue={settings[f.key]}
            style={{ maxWidth: "6rem" }}
          />
        </label>
      ))}
      {state.error ? <p className={styles.errRow}>{state.error}</p> : null}
      {state.ok ? <p className={styles.okRow}>Đã lưu cài đặt.</p> : null}
      <button type="submit" className={styles.go} disabled={pending}>
        <Icon name="check" />
        {pending ? "Đang lưu…" : "Lưu cài đặt"}
      </button>
    </form>
  );
}
