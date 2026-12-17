import type { ReactNode } from "react";
import styles from "../ui.module.css";

// Badge dùng chung (UIDesignSpec §5, Nhóm 2) — một kiểu, nhiều tông trạng thái.
export type BadgeTone = "mute" | "ok" | "due" | "late" | "crit";

const toneClass: Record<BadgeTone, string> = {
  mute: styles.badge,
  ok: `${styles.badge} ${styles.ok}`,
  due: `${styles.badge} ${styles.due}`,
  late: `${styles.badge} ${styles.late}`,
  crit: styles.critBadge,
};

export default function Badge({
  tone = "mute",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return <span className={[toneClass[tone], className].filter(Boolean).join(" ")}>{children}</span>;
}
