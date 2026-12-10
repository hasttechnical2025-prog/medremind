"use client";

import { useActionState, useEffect, useState } from "react";
import { brand } from "@/lib/env";
import { login, type LoginState } from "./actions";
import styles from "./login.module.css";

const initial: LoginState = { error: null };

export default function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initial);
  const [standalone, setStandalone] = useState(true);

  useEffect(() => {
    // Giữ đăng nhập iOS: PWA màn hình chính có kho lưu trữ tách khỏi Safari, nên phải
    // thêm app vào màn hình chính TRƯỚC rồi mở từ biểu tượng mới đăng nhập (docs/03).
    const mm = window.matchMedia("(display-mode: standalone)").matches;
    const nav = window.navigator as Navigator & { standalone?: boolean };
    setStandalone(mm || nav.standalone === true);
  }, []);

  return (
    <form action={formAction} className={styles.form}>
      <div className={styles.fld}>
        <label htmlFor="username">Tên đăng nhập</label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
      </div>
      <div className={styles.fld}>
        <label htmlFor="password">Mật khẩu</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
        />
      </div>
      <label className={styles.keep}>
        <input type="checkbox" name="keep" defaultChecked /> Giữ đăng nhập trên
        máy này
      </label>
      <div className={styles.err} role="alert">
        {state.error ?? ""}
      </div>
      <button className={styles.go} type="submit" disabled={pending}>
        {pending ? "Đang đăng nhập…" : "Đăng nhập"}
      </button>
      <p className={styles.support}>{brand.supportText}</p>
      {!standalone ? (
        <div className={styles.hint}>
          <b>Dùng trên điện thoại?</b> Hãy <b>Thêm vào màn hình chính</b> trước,
          mở app từ biểu tượng rồi mới đăng nhập — để máy nhớ đăng nhập lâu dài
          (quan trọng với iPhone).
        </div>
      ) : null}
    </form>
  );
}
