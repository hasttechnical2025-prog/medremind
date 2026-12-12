// Service worker: CHỈ phục vụ thông báo đẩy (docs/03). KHÔNG cache dữ liệu có đăng nhập.
// Nhận payload JSON {title, body, tag, url} từ server (lib/messages.ts PushPayload).

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = {};
  }
  const title = data.title || "Nhắc uống thuốc";
  const options = {
    body: data.body || "",
    tag: data.tag || undefined,
    // Nhắc lại THAY THẾ thông báo cũ cùng tag thay vì chồng lên.
    renotify: Boolean(data.tag),
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    lang: "vi",
    // Android: giữ trên màn hình + rung. iPhone bỏ qua, không sao.
    requireInteraction: true,
    vibrate: [300, 150, 300, 150, 600],
    data: { url: data.url || "/" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        // Nếu app đang mở: focus cửa sổ đó. Ngược lại: mở cửa sổ mới.
        for (const client of clients) {
          if ("focus" in client) {
            client.focus();
            if ("navigate" in client && target !== "/") client.navigate(target);
            return;
          }
        }
        if (self.clients.openWindow) return self.clients.openWindow(target);
      }),
  );
});
