"use client";

import kit from "./ui-kit.module.css";

/** Công tắc bật/tắt kiểu iOS (UIDesignSpec §5, Nhóm 2). Vùng chạm >= 44px. */
export default function Switch({
  checked,
  onChange,
  disabled,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  "aria-label": string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      className={checked ? `${kit.switchWrap} ${kit.switchOn}` : kit.switchWrap}
      onClick={() => onChange(!checked)}
    >
      <span className={kit.switchTrack} aria-hidden="true">
        <span className={kit.switchKnob} />
      </span>
    </button>
  );
}
