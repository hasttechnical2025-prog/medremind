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
  { key: "critical_alert_after_minutes", label: "Báo sớm thuốc quan trọng (phút)" },
  { key: "missed_after_minutes", label: "Đánh dấu bỏ lỡ sau (phút)" },
];

export default function ReminderSettings({ settings }: { settings: Settings }) {
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(
    updateSettings,
    { error: null, ok: false },
  );

  return (
    <form action={formAction} className={styles.cardGroup}>
      {FIELDS.map((f) => (
        <label key={f.key} className={`${styles.setRow} ${styles.setRowTight}`}>
          <span className={styles.setLead}>
            <span className={styles.setT}>{f.label}</span>
          </span>
          <input
            className={styles.numField}
            type="number"
            name={f.key}
            min={0}
            defaultValue={settings[f.key]}
          />
        </label>
      ))}
      <div className={styles.saveRow}>
        {state.error ? (
          <span className={styles.errRow} style={{ marginRight: "auto", alignSelf: "center" }}>
            {state.error}
          </span>
        ) : null}
        {state.ok ? (
          <span className={styles.okRow} style={{ marginRight: "auto", alignSelf: "center" }}>
            Đã lưu.
          </span>
        ) : null}
        <button type="submit" className={styles.saveBtn} disabled={pending}>
          <Icon name="check" />
          {pending ? "Đang lưu…" : "Lưu cài đặt"}
        </button>
      </div>
    </form>
  );
}
