import styles from "../ui.module.css";

// Thanh tiến độ dùng chung (UIDesignSpec §5, Nhóm 2). value: 0..100.
export default function ProgressBar({
  value,
  color,
}: {
  value: number;
  color?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={styles.bar}>
      <span
        className={styles.barFill}
        style={color ? { width: `${pct}%`, background: color } : { width: `${pct}%` }}
      />
    </div>
  );
}
