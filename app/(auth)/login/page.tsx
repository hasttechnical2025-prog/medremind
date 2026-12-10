import { brand } from "@/lib/env";
import LoginForm from "./LoginForm";
import styles from "./login.module.css";

export default function LoginPage() {
  return (
    <main className={styles.login}>
      <div className={styles.logo} aria-hidden="true">
        +
      </div>
      <h1 className={styles.h1}>{brand.appName}</h1>
      <p className={styles.sub}>
        Đăng nhập bằng tài khoản được quản trị viên cấp. Ứng dụng không cho tự
        đăng ký.
      </p>
      <LoginForm />
    </main>
  );
}
