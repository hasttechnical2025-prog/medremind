"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import type { NotifyPrefs } from "@/lib/types";
import Icon from "../Icon";
import { Badge, InsetGroup, InsetRow, Switch, useToast } from "../ui";
import s from "./account.module.css";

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

export default function Notifications({
  initial,
  isAdmin = false,
}: {
  initial: NotifyPrefs;
  isAdmin?: boolean;
}) {
  const [standalone, setStandalone] = useState(true);
  const [perm, setPerm] = useState<PermState>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);

  const [push, setPush] = useState(initial.notify_push);
  const [telegram, setTelegram] = useState(initial.notify_telegram);
  const [critAdmin, setCritAdmin] = useState(initial.notify_critical_admin);
  const [tgConnected] = useState(initial.telegram_connected);
  const [linkCode, setLinkCode] = useState<{
    code: string;
    bot: string | null;
  } | null>(null);

  const { showToast } = useToast();
  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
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
        showToast("Thiếu cấu hình khóa thông báo. Báo quản trị viên.");
        setBusy(false);
        return;
      }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
      const json = sub.toJSON() as {
        endpoint?: string;
        keys?: { p256dh?: string; auth?: string };
      };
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
      showToast("Đã bật thông báo trên máy này.");
    } catch {
      showToast("Chưa bật được. Thử lại hoặc kiểm tra quyền thông báo của máy.");
    }
    setBusy(false);
  }

  async function disable() {
    setBusy(true);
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
      showToast("Đã tắt thông báo trên máy này.");
    } catch {
      showToast("Chưa tắt được. Thử lại.");
    }
    setBusy(false);
  }

  async function sendTest() {
    setBusy(true);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = (await res.json()) as { sent?: number };
      if (res.ok && (data.sent ?? 0) > 0) showToast("Đã gửi thông báo thử.");
      else showToast("Chưa có thiết bị nào. Bật thông báo trên máy này trước.");
    } catch {
      showToast("Gửi thử thất bại. Kiểm tra mạng và thử lại.");
    }
    setBusy(false);
  }

  async function setPref(next: {
    push?: boolean;
    telegram?: boolean;
    criticalAdmin?: boolean;
  }) {
    try {
      await createClient().rpc("mr_set_my_prefs", {
        p_large_text: null,
        p_notify_push: next.push ?? null,
        p_notify_telegram: next.telegram ?? null,
        p_notify_critical_admin: next.criticalAdmin ?? null,
      });
    } catch {
      // Lần tải lại sau sẽ đồng bộ với server.
    }
  }

  async function createLinkCode() {
    setBusy(true);
    try {
      const res = await fetch("/api/telegram/link-code", { method: "POST" });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { code: string; bot: string | null };
      setLinkCode(data);
    } catch {
      showToast("Chưa tạo được mã. Thử lại.");
    }
    setBusy(false);
  }

  const deviceOn = perm === "granted" && subscribed;

  return (
    <InsetGroup>
      {/* Thông báo đẩy trên máy này */}
      {perm === "unsupported" ? (
        <InsetRow
          icon={<Icon name="bell" />}
          iconTone="mute"
          title="Thông báo trên máy này"
          subtitle="Máy hoặc trình duyệt này không hỗ trợ thông báo đẩy."
        />
      ) : !standalone ? (
        <InsetRow
          icon={<Icon name="bell" />}
          iconTone="warn"
          title="Thông báo trên máy này"
          subtitle="Hãy thêm app vào màn hình chính, mở từ biểu tượng rồi mới bật được. (iPhone: Chia sẻ › Thêm vào MH chính.)"
        />
      ) : perm === "denied" ? (
        <InsetRow
          icon={<Icon name="bell" />}
          iconTone="bad"
          title="Thông báo trên máy này"
          subtitle="Đang bị chặn. Mở Cài đặt của máy cho app này và cho phép Thông báo."
          trailing={<Badge tone="late">Bị chặn</Badge>}
        />
      ) : (
        <InsetRow
          icon={<Icon name="bell" />}
          iconTone={deviceOn ? "acc" : "mute"}
          title="Thông báo trên máy này"
          subtitle={deviceOn ? "Đang bật nhận nhắc" : "Bật để máy này nhận nhắc"}
          trailing={
            <Switch
              checked={deviceOn}
              disabled={busy}
              onChange={(next) => (next ? enable() : disable())}
              aria-label="Thông báo trên máy này"
            />
          }
        />
      )}

      {deviceOn ? (
        <InsetRow
          title="Kiểm tra thông báo"
          subtitle="Gửi một thông báo thử tới máy này"
          trailing={
            <button
              type="button"
              className={s.pillAction}
              onClick={sendTest}
              disabled={busy}
            >
              Gửi thử
            </button>
          }
        />
      ) : null}

      {/* Bật/tắt 2 kênh nhận nhắc */}
      <InsetRow
        title="Kênh: Thông báo đẩy"
        subtitle="Kênh nhắc chính trên điện thoại"
        trailing={
          <Switch
            checked={push}
            onChange={(next) => {
              setPush(next);
              void setPref({ push: next });
            }}
            aria-label="Kênh thông báo đẩy"
          />
        }
      />
      <InsetRow
        title="Kênh: Telegram"
        subtitle="Kênh nhắc phụ khi cần dự phòng"
        trailing={
          <Switch
            checked={telegram}
            onChange={(next) => {
              setTelegram(next);
              void setPref({ telegram: next });
            }}
            aria-label="Kênh Telegram"
          />
        }
      />

      {/* Cảnh báo thuốc quan trọng cho Admin (M3) */}
      {isAdmin ? (
        <InsetRow
          icon={<Icon name="alertTri" />}
          iconTone={critAdmin ? "bad" : "mute"}
          title="Cảnh báo thuốc quan trọng"
          subtitle="Báo ngay khi có thuốc quan trọng quá giờ chưa xác nhận"
          trailing={
            <Switch
              checked={critAdmin}
              onChange={(next) => {
                setCritAdmin(next);
                void setPref({ criticalAdmin: next });
                showToast(
                  next
                    ? "Đã bật cảnh báo thuốc quan trọng."
                    : "Đã tắt cảnh báo thuốc quan trọng.",
                );
              }}
              aria-label="Cảnh báo thuốc quan trọng"
            />
          }
        />
      ) : null}

      {/* Kết nối Telegram */}
      {tgConnected ? (
        <InsetRow
          title="Kết nối Telegram"
          subtitle="Đã liên kết tài khoản nhận tin"
          trailing={<Badge tone="ok">Đã kết nối</Badge>}
        />
      ) : linkCode ? (
        <div className={s.tgCodeBox} data-selectable="true">
          <div className={s.tgCodeHead}>Mã kết nối: {linkCode.code}</div>
          <div className={s.tgCodeText}>
            Mở Telegram, tìm{" "}
            <strong>{linkCode.bot ? `@${linkCode.bot}` : "bot của gia đình"}</strong>
            , gửi tin: <strong>/start {linkCode.code}</strong>
          </div>
          <div className={s.tgCodeHint}>
            Mã dùng một lần, hết hạn sau 15 phút.
          </div>
        </div>
      ) : (
        <InsetRow
          title="Kết nối Telegram"
          subtitle="Chưa kết nối"
          trailing={
            <button
              type="button"
              className={s.pillAction}
              onClick={createLinkCode}
              disabled={busy}
            >
              Tạo mã
            </button>
          }
        />
      )}
    </InsetGroup>
  );
}
