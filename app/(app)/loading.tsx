import styles from "./ui.module.css";

// Khung chờ hiện ngay khi chuyển tab (header + thanh điều hướng vẫn giữ nguyên),
// để người dùng thấy phản hồi tức thì thay vì màn trống trong lúc tải dữ liệu.
export default function Loading() {
  return (
    <div className={styles.skWrap} aria-hidden="true">
      <div className={styles.skCard}>
        <div className={`${styles.skLine} ${styles.skW40}`} />
        <div className={`${styles.skLine} ${styles.skW80}`} />
      </div>
      <div className={styles.skCard}>
        <div className={`${styles.skLine} ${styles.skW60}`} />
        <div className={styles.skLine} />
        <div className={`${styles.skLine} ${styles.skW40}`} />
      </div>
      <div className={styles.skCard}>
        <div className={`${styles.skLine} ${styles.skW60}`} />
        <div className={`${styles.skLine} ${styles.skW80}`} />
      </div>
    </div>
  );
}
