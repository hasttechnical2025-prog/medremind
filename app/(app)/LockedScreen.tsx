import LogoutButton from "./LogoutButton";
import styles from "./ui.module.css";

export default function LockedScreen() {
  return (
    <main className={styles.locked}>
      <h1 className={styles.ttl}>Tài khoản đã bị khóa</h1>
      <p className={styles.md}>Liên hệ quản trị viên để được mở khóa.</p>
      <div>
        <LogoutButton />
      </div>
    </main>
  );
}
