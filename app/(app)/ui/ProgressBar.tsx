import styles from "../ui.module.css";

// Thanh tiến độ dùng chung (UIDesignSpec §5, Nhóm 2). value: 0..100.
export default function ProgressBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={styles.bar}>
      <span className={styles.barFill} style={{ width: `${pct}%` }} />
    </div>
  );
}
