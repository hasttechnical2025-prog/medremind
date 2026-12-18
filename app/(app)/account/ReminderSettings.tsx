"use client";

import { useActionState, useEffect, useState } from "react";
import { formatNumber } from "@/lib/format";
import { updateSettings, type SettingsState } from "./settings-actions";
import type { Settings } from "@/lib/types";
import Icon from "../Icon";
import { Button, InsetGroup, InsetRow, useToast } from "../ui";
import s from "./account.module.css";

const FIELDS: {
  key: keyof Settings;
  label: string;
  step: number;
  min: number;
  max: number;
}[] = [
  { key: "repeat_minutes", label: "Nhắc lại sau (phút)", step: 5, min: 5, max: 60 },
  { key: "max_repeats", label: "Số lần nhắc lại tối đa", step: 1, min: 0, max: 5 },
  { key: "alert_after_minutes", label: "Báo người theo dõi sau (phút)", step: 5, min: 5, max: 180 },
  { key: "critical_alert_after_minutes", label: "Thuốc quan trọng báo sớm (phút)", step: 5, min: 5, max: 60 },
  { key: "missed_after_minutes", label: "Đánh dấu bỏ lỡ sau (phút)", step: 15, min: 30, max: 360 },
];

export default function ReminderSettings({ settings }: { settings: Settings }) {
  const [vals, setVals] = useState<Record<keyof Settings, number>>(() => ({
    ...settings,
  }));
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(
    updateSettings,
    { error: null, ok: false },
  );
  const { showToast } = useToast();

  useEffect(() => {
    if (state.ok) {
      showToast("Đã lưu cài đặt nhắc.");
    }
  }, [state.ok, showToast]);

  function adjust(key: keyof Settings, delta: number, min: number, max: number) {
    setVals((cur) => ({
      ...cur,
      [key]: Math.max(min, Math.min(max, cur[key] + delta)),
    }));
  }

  return (
    <form action={formAction}>
      <InsetGroup>
        {FIELDS.map((f) => (
          <InsetRow
            key={f.key}
            title={f.label}
            trailing={
              <>
                <input type="hidden" name={f.key} value={vals[f.key]} />
                <div className={s.stepper}>
                  <button
                    type="button"
                    aria-label={`Giảm ${f.label}`}
                    onClick={() => adjust(f.key, -f.step, f.min, f.max)}
                  >
                    −
                  </button>
                  <span>{formatNumber(vals[f.key])}</span>
                  <button
                    type="button"
                    aria-label={`Tăng ${f.label}`}
                    onClick={() => adjust(f.key, f.step, f.min, f.max)}
                  >
                    +
                  </button>
                </div>
              </>
            }
          />
        ))}
        <div className={s.saveBar}>
          {state.error ? (
            <span className={s.errText} role="alert">
              {state.error}
            </span>
          ) : null}
          <Button
            type="submit"
            variant="primary"
            icon={<Icon name="check" />}
            disabled={pending}
          >
            {pending ? "Đang lưu…" : "Lưu cài đặt"}
          </Button>
        </div>
      </InsetGroup>
    </form>
  );
}
