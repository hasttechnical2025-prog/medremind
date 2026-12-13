"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import type { NotifyPrefs } from "@/lib/types";
import styles from "../ui.module.css";

// Thẻ "Thông báo" trong tab Tài khoản (Pha 3): bật/tắt thông báo đẩy trên máy này,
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

function Switch({ on }: { on: boolean }) {
  return (
    <span
      className={on ? `${styles.switch} ${styles.switchOn}` : styles.switch}
      aria-hidden="true"
    />
  );
}

export default function Notifications({ initial }: { initial: NotifyPrefs }) {
  const [standalone, setStandalone] = useState(true);
  const [perm, setPerm] = useState<PermState>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [push, setPush] = useState(initial.notify_push);
  const [telegram, setTelegram] = useState(initial.notify_telegram);
  const [tgConnected] = useState(initial.telegram_connected);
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

  async function disable() {
    setBusy(true);
    setMsg(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setMsg("Đã tắt thông báo trên máy này.");
    } catch {
      setMsg("Chưa tắt được. Thử lại.");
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

  const deviceOn = perm === "granted" && subscribed;

  return (
    <>
      <div className={styles.cardGroup}>
        {/* Thông báo đẩy trên máy này */}
        {perm === "unsupported" ? (
          <div className={`${styles.setRow} ${styles.setRowTight}`}>
            <span className={styles.setLead}>
              <span className={styles.setT}>Thông báo trên máy này</span>
              <span className={styles.setS}>Máy hoặc trình duyệt này không hỗ trợ thông báo đẩy.</span>
            </span>
          </div>
        ) : !standalone ? (
          <div className={`${styles.setRow} ${styles.setRowTight}`}>
            <span className={styles.setLead}>
              <span className={styles.setT}>Thông báo trên máy này</span>
              <span className={styles.setS}>
                Hãy thêm app vào màn hình chính, mở app từ biểu tượng rồi mới bật được. (iPhone: Chia
                sẻ › Thêm vào MH chính. Android: menu › Thêm vào MH chính.)
              </span>
            </span>
          </div>
        ) : perm === "denied" ? (
          <div className={`${styles.setRow} ${styles.setRowTight}`}>
            <span className={styles.setLead}>
              <span className={styles.setT}>Thông báo trên máy này</span>
              <span className={styles.setS}>
                Đang bị chặn. Mở phần Cài đặt của máy cho app này và cho phép Thông báo, rồi quay lại.
              </span>
            </span>
          </div>
        ) : (
          <label className={`${styles.setRow} ${styles.setRowTight}`}>
            <span className={styles.setLead}>
              <span className={styles.setT}>Thông báo trên máy này</span>
              <span className={styles.setS}>Bật để máy này nhận nhắc</span>
            </span>
            <input
              type="checkbox"
              checked={deviceOn}
              disabled={busy}
              onChange={(e) => (e.target.checked ? enable() : disable())}
            />
            <Switch on={deviceOn} />
          </label>
        )}

        {deviceOn ? (
          <div className={`${styles.setRow} ${styles.setRowTight}`}>
            <span className={styles.setLead}>
              <span className={styles.setS}>Kiểm tra máy có nhận được không</span>
            </span>
            <button type="button" className={styles.pillBtn} onClick={sendTest} disabled={busy}>
              Gửi thử
            </button>
          </div>
        ) : null}

        {/* Hai kênh */}
        <label className={`${styles.setRow} ${styles.setRowTight}`}>
          <span className={styles.setLead}>
            <span className={styles.setT}>Kênh: Thông báo đẩy</span>
          </span>
          <input
            type="checkbox"
            checked={push}
            onChange={(e) => {
              setPush(e.target.checked);
              setPref({ push: e.target.checked });
            }}
          />
          <Switch on={push} />
        </label>
        <label className={`${styles.setRow} ${styles.setRowTight}`}>
          <span className={styles.setLead}>
            <span className={styles.setT}>Kênh: Telegram</span>
          </span>
          <input
            type="checkbox"
            checked={telegram}
            onChange={(e) => {
              setTelegram(e.target.checked);
              setPref({ telegram: e.target.checked });
            }}
          />
          <Switch on={telegram} />
        </label>

        {/* Kết nối Telegram */}
        {tgConnected ? (
          <div className={`${styles.setRow} ${styles.setRowTight}`}>
            <span className={styles.setLead}>
              <span className={styles.setT}>Kết nối Telegram</span>
              <span className={styles.setS}>Đã kết nối</span>
            </span>
            <span className={`${styles.badge} ${styles.ok}`}>Đã kết nối</span>
          </div>
        ) : linkCode ? (
          <div
            className={`${styles.setRow} ${styles.setRowTight}`}
            style={{ flexDirection: "column", alignItems: "flex-start", gap: "0.25rem" }}
          >
            <span className={styles.setT}>Mã kết nối: {linkCode.code}</span>
            <span className={styles.setS}>
              Mở Telegram, tìm {linkCode.bot ? `@${linkCode.bot}` : "bot của gia đình"}, gửi tin:{" "}
              <strong>/start {linkCode.code}</strong>
            </span>
            <span className={styles.setS}>Mã dùng một lần, hết hạn sau 15 phút.</span>
          </div>
        ) : (
          <div className={`${styles.setRow} ${styles.setRowTight}`}>
            <span className={styles.setLead}>
              <span className={styles.setT}>Kết nối Telegram</span>
              <span className={styles.setS}>Chưa kết nối</span>
            </span>
            <button type="button" className={styles.pillBtn} onClick={createLinkCode} disabled={busy}>
              Tạo mã
            </button>
          </div>
        )}
      </div>

      {msg ? <div className={styles.footNote} style={{ margin: "0.375rem 0.375rem 0" }}>{msg}</div> : null}
    </>
  );
}
