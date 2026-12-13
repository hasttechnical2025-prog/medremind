import { brand } from "@/lib/env";
import LoginForm from "./LoginForm";
import styles from "./login.module.css";

export default function LoginPage() {
  return (
    <main className={styles.login}>
      <div className={styles.head}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={styles.logo}
          src="/icons/icon-512.png"
          alt=""
          aria-hidden="true"
          width={84}
          height={84}
        />
        <h1 className={styles.h1}>{brand.appName}</h1>
      </div>
      <LoginForm />
    </main>
  );
}
