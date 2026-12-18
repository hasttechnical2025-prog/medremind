// Bộ đệm SWR (Stale-While-Revalidate) nhẹ trong RAM phía client cho 4 tab gốc.
// Giữ dữ liệu đã tải giữa các lần chuyển tab -> chuyển tab 0ms, làm tươi âm thầm ở nền.
// Không lưu token hay dữ liệu nhạy cảm ra localStorage; xóa sạch khi tải lại trang / đăng xuất.

export type CacheEntry<T> = {
  data: T;
  updatedAt: number;
};

const store = new Map<string, CacheEntry<unknown>>();
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

/** Đọc dữ liệu đang giữ trong RAM (kể cả đã cũ để hiển thị tức thì). */
export function getCached<T>(key: string): CacheEntry<T> | undefined {
  return store.get(key) as CacheEntry<T> | undefined;
}

/** Ghi dữ liệu mới vào bộ đệm và báo các thành phần đang theo dõi. */
export function setCached<T>(key: string, data: T, now = Date.now()): void {
  store.set(key, { data, updatedAt: now });
  notify();
}

/** Kiểm tra dữ liệu còn tươi trong khoảng maxAgeMs hay không. */
export function isFresh(
  key: string,
  maxAgeMs = 30_000,
  now = Date.now(),
): boolean {
  const entry = store.get(key);
  if (!entry) return false;
  return now - entry.updatedAt < maxAgeMs;
}

/** Đánh dấu một khóa đã hết hạn (giữ nguyên bản cũ để tránh chớp trắng, nhưng lần đọc tới sẽ tải nền). */
export function markStale(key: string): void {
  const entry = store.get(key);
  if (!entry) return;
  store.set(key, { data: entry.data, updatedAt: 0 });
  notify();
}

/** Xóa hẳn một khóa khỏi bộ đệm. */
export function invalidateCache(key: string): void {
  if (store.delete(key)) notify();
}

/** Xóa mọi khóa bắt đầu bằng prefix (ví dụ "today:" hoặc "history:"). */
export function invalidatePrefix(prefix: string): void {
  let changed = false;
  for (const k of Array.from(store.keys())) {
    if (k.startsWith(prefix)) {
      store.delete(k);
      changed = true;
    }
  }
  if (changed) notify();
}

/** Xóa toàn bộ bộ đệm (dùng khi đăng xuất). */
export function clearCache(): void {
  if (store.size === 0) return;
  store.clear();
  notify();
}

/** Đăng ký nhận thông báo khi bộ đệm thay đổi. */
export function subscribeCache(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
