import { brand } from "@/lib/env";
import { formatLongDate, formatNumber } from "@/lib/format";
import styles from "./page.module.css";

// Trang tạm của Pha 0: chứng minh nền tảng chạy (tên/màu theo env, định dạng ngày/số,
// tokens, font Inter, PWA). Màn Đăng nhập và Hôm nay thật sẽ làm ở Pha 1.
export default function Home() {
  const today = new Date();
  return (
    <main className={styles.wrap}>
      <div className={styles.logo} aria-hidden="true">
        +
      </div>
      <h1 className={styles.title}>{brand.appName}</h1>
      <p className={styles.date}>{formatLongDate(today)}</p>
      <div className={styles.card}>
        <p className={styles.lead}>Nền tảng Pha 0 đã sẵn sàng.</p>
        <p className={styles.muted}>
          Màn Đăng nhập và Hôm nay sẽ có ở Pha 1. Đây là trang kiểm tra nền tảng.
        </p>
        <dl className={styles.checks}>
          <div>
            <dt>Định dạng ngày</dt>
            <dd>{formatLongDate("2026-12-09")}</dd>
          </div>
          <div>
            <dt>Định dạng số</dt>
            <dd>{formatNumber(1234.5)}</dd>
          </div>
        </dl>
      </div>
      <p className={styles.footer}>
        App chỉ nhắc và ghi lại. App không thay lời dặn của bác sĩ hoặc dược sĩ.
      </p>
    </main>
  );
}
