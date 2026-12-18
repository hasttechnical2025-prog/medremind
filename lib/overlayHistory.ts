// Đồng bộ SlideView & Sheet với nút Back hệ thống (vuốt mép trên Android/iOS).
// Mỗi overlay mở ra sẽ push 1 mốc nhẹ vào window.history (giữ nguyên URL và state Next.js);
// khi người dùng vuốt Back, trình duyệt lùi mốc này để đóng đúng overlay trên cùng thay vì nhảy sang tab trước.

let seq = 0;
const activeStack: number[] = [];

type OverlayHistoryState = {
  __mrOverlay?: number;
  [key: string]: unknown;
};

/**
 * Đăng ký một overlay (SlideView hoặc Sheet) vào ngăn xếp nút Back của trình duyệt.
 * Trả về hàm cleanup gọi khi overlay đóng (bằng nút trong app, bấm nền, Esc hoặc vuốt mép trái).
 */
export function bindOverlayBack(onBackClose: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const id = ++seq;
  activeStack.push(id);

  const curState =
    window.history.state && typeof window.history.state === "object"
      ? (window.history.state as OverlayHistoryState)
      : {};

  try {
    window.history.pushState(
      { ...curState, __mrOverlay: id },
      "",
      window.location.href,
    );
  } catch {
    // Một số môi trường hạn chế pushState: vẫn cho overlay chạy bình thường.
  }

  let poppedByBrowser = false;

  const onPopState = () => {
    const top = activeStack[activeStack.length - 1];
    const state = window.history.state as OverlayHistoryState | null;
    // Chỉ đóng khi overlay này đang nằm trên cùng và mốc của nó vừa bị trình duyệt pop ra.
    if (top === id && state?.__mrOverlay !== id) {
      activeStack.pop();
      poppedByBrowser = true;
      onBackClose();
    }
  };

  window.addEventListener("popstate", onPopState);

  return () => {
    window.removeEventListener("popstate", onPopState);
    const idx = activeStack.lastIndexOf(id);
    if (idx !== -1) activeStack.splice(idx, 1);

    // Nếu người dùng đóng bằng nút trong app (không phải nút Back hệ thống),
    // dọn mốc __mrOverlay vừa push để nút Back tiếp theo hoạt động đúng.
    if (!poppedByBrowser) {
      const state = window.history.state as OverlayHistoryState | null;
      if (state?.__mrOverlay === id) {
        window.history.back();
      }
    }
  };
}
