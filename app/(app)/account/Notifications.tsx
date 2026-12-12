"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import type { NotifyPrefs } from "@/lib/types";
import Icon from "../Icon";
import styles from "../ui.module.css";

// Thẻ "Thông báo" trong tab Tài khoản (Pha 3): bật thông báo đẩy trên máy này,
// gửi thử, bật/tắt từng kênh, và kết nối Telegram. Xin quyền BẮT BUỘC bấm tay (yêu cầu của iOS).

type PermState = "default" | "granted" | "denied" | "unsupported";

/** Chuỗi khóa VAPID (base64url) -> Uint8Array cho applicationServerKey. */
function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export default function Notifications({ initial }: { initial: NotifyPrefs }) {
  const [standalone, setStandalone] = useState(true);
  const [perm, setPerm] = useState<PermState>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [push, setPush] = useState(initial.notify_push);
  const [telegram, setTelegram] = useState(initial.notify_telegram);
  const [tgConnected, setTgConnected] = useState(initial.telegram_connected);
  const [linkCode, setLinkCode] = useState<{ code: string; bot: string | null } | null>(null);

  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setStandalone(Boolean(isStandalone));

    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      setPerm("unsupported");
      return;
    }
    setPerm(Notification.permission as PermState);
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setSubscribed(!!sub))
      .catch(() => {});
  }, []);

  async function enable() {
    setBusy(true);
    setMsg(null);
    try {
      const result = await Notification.requestPermission();
      setPerm(result as PermState);
      if (result !== "granted") {
        setBusy(false);
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      if (!vapidKey) {
        setMsg("Thiếu cấu hình khóa thông báo. Báo quản trị viên.");
        setBusy(false);
        return;
      }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
      const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
          userAgent: navigator.userAgent,
        }),
      });
      if (!res.ok) throw new Error("save_failed");
      setSubscribed(true);
      setMsg("Đã bật thông báo trên máy này.");
    } catch {
      setMsg("Chưa bật được. Thử lại hoặc kiểm tra quyền thông báo của máy.");
    }
    setBusy(false);
  }

  async function sendTest() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = (await res.json()) as { sent?: number };
      if (res.ok && (data.sent ?? 0) > 0) setMsg("Đã gửi thông báo thử.");
      else setMsg("Chưa có thiết bị nào. Bật thông báo trên máy này trước.");
    } catch {
      setMsg("Gửi thử thất bại. Kiểm tra mạng và thử lại.");
    }
    setBusy(false);
  }

  async function setPref(next: { push?: boolean; telegram?: boolean }) {
    try {
      await createClient().rpc("mr_set_my_prefs", {
        p_large_text: null,
        p_notify_push: next.push ?? null,
        p_notify_telegram: next.telegram ?? null,
      });
    } catch {
      // Lần tải lại sau sẽ đồng bộ với server.
    }
  }

  async function createLinkCode() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/telegram/link-code", { method: "POST" });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { code: string; bot: string | null };
      setLinkCode(data);
    } catch {
      setMsg("Chưa tạo được mã. Thử lại.");
    }
    setBusy(false);
  }

  return (
    <div className={styles.adminWrap}>
      <div className={styles.sectionTitle}>
        <Icon name="bell" className={styles.icoAcc} />
        Thông báo
      </div>

      {/* Thông báo đẩy trên máy này */}
      <div className={styles.hrow} style={{ flexDirection: "column", gap: "0.625rem" }}>
        <div className={styles.mn}>Thông báo trên máy này</div>

        {perm === "unsupported" ? (
          <div className={styles.md}>Máy hoặc trình duyệt này không hỗ trợ thông báo đẩy.</div>
        ) : !standalone ? (
          <div className={styles.ro}>
            Hãy thêm app vào màn hình chính trước, mở app từ biểu tượng rồi mới bật thông báo.
            (iPhone: nút Chia sẻ › Thêm vào MH chính. Android: menu › Thêm vào MH chính.)
          </div>
        ) : perm === "denied" ? (
          <div className={styles.ro}>
            Thông báo đang bị chặn. Mở phần Cài đặt của máy cho app này và cho phép Thông báo, rồi quay lại.
          </div>
        ) : subscribed && perm === "granted" ? (
          <div className={styles.okRow}>Đã bật trên máy này.</div>
        ) : (
          <button type="button" className={styles.go} onClick={enable} disabled={busy}>
            <Icon name="bell" />
            {busy ? "Đang bật…" : "Bật thông báo"}
          </button>
        )}

        {perm === "granted" && subscribed ? (
          <button type="button" className={styles.textBtn} onClick={sendTest} disabled={busy}>
            Gửi thử thông báo
          </button>
        ) : null}

        {msg ? <div className={styles.md}>{msg}</div> : null}
      </div>

      {/* Hai công tắc kênh */}
      <div className={styles.hrow} style={{ flexDirection: "column", gap: "0.5rem" }}>
        <div className={styles.mn}>Kênh nhận nhắc</div>
        <label className={styles.switchLbl}>
          <span>Thông báo đẩy</span>
          <input
            type="checkbox"
            checked={push}
            onChange={(e) => {
              setPush(e.target.checked);
              setPref({ push: e.target.checked });
            }}
          />
          <span
            className={push ? `${styles.switch} ${styles.switchOn}` : styles.switch}
            aria-hidden="true"
          />
        </label>
        <label className={styles.switchLbl}>
          <span>Telegram</span>
          <input
            type="checkbox"
            checked={telegram}
            onChange={(e) => {
              setTelegram(e.target.checked);
              setPref({ telegram: e.target.checked });
            }}
          />
          <span
            className={telegram ? `${styles.switch} ${styles.switchOn}` : styles.switch}
            aria-hidden="true"
          />
        </label>
        <div className={styles.md}>
          Tắt một kênh thì bạn không nhận nhắc qua kênh đó. Thông báo chỉ để nhắc; xác nhận đã uống làm trong app.
        </div>
      </div>

      {/* Kết nối Telegram (kênh phụ) */}
      <div className={styles.hrow} style={{ flexDirection: "column", gap: "0.5rem" }}>
        <div className={styles.mn}>Kết nối Telegram</div>
        {tgConnected ? (
          <div className={styles.okRow}>Đã kết nối.</div>
        ) : linkCode ? (
          <div className={styles.cred}>
            <div className={styles.credTitle}>Mã kết nối: {linkCode.code}</div>
            <div className={styles.md}>
              Mở Telegram, tìm {linkCode.bot ? `@${linkCode.bot}` : "bot của gia đình"}, gửi tin:
            </div>
            <div className={styles.credRow}>
              <strong>/start {linkCode.code}</strong>
            </div>
            <div className={styles.md}>Mã dùng một lần, hết hạn sau 15 phút.</div>
          </div>
        ) : (
          <>
            <div className={styles.md}>Chưa kết nối. Tạo mã rồi gửi cho bot trong Telegram.</div>
            <button type="button" className={styles.ghostBtn} style={{ alignSelf: "flex-start" }} onClick={createLinkCode} disabled={busy}>
              Tạo mã kết nối
            </button>
          </>
        )}
      </div>
    </div>
  );
}
