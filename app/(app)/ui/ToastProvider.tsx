"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import kit from "./ui-kit.module.css";

export type ToastOptions = {
  message: string;
  /** Nếu có: hiện nút Hoàn tác với đếm ngược (mặc định 5 giây). */
  undoLabel?: string;
  undoSeconds?: number;
  onUndo?: () => void;
  /** Gọi khi hết giờ đếm ngược mà người dùng KHÔNG bấm Hoàn tác. */
  onCommit?: () => void;
  /** Thời gian tự đóng cho toast thông thường (ms, mặc định 2800). */
  durationMs?: number;
};

type ActiveToast = {
  id: number;
  message: string;
  undoLabel: string;
  secondsLeft: number | null;
};

type ToastApi = {
  showToast: (opts: ToastOptions | string) => void;
  dismissToast: () => void;
};

const ToastContext = createContext<ToastApi>({
  showToast: () => {},
  dismissToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

/** Provider hiển thị FloatingToast nổi trên BottomNav (không làm nhảy bố cục). */
export function ToastProvider({
  children,
  hideNav = false,
}: {
  children: ReactNode;
  hideNav?: boolean;
}) {
  const [toast, setToast] = useState<ActiveToast | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const callbacksRef = useRef<{ onUndo?: () => void; onCommit?: () => void }>({});
  const seqRef = useRef(0);

  const clearActive = useCallback((commitPending: boolean) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const cb = callbacksRef.current;
    callbacksRef.current = {};
    if (commitPending && cb.onCommit) {
      cb.onCommit();
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearActive(false);
    setToast(null);
  }, [clearActive]);

  const showToast = useCallback(
    (input: ToastOptions | string) => {
      const opts: ToastOptions =
        typeof input === "string" ? { message: input } : input;
      // Nếu có toast cũ đang chờ commit (undo chưa bấm), commit ngay trước khi thay toast mới.
      clearActive(true);
      const id = ++seqRef.current;
      callbacksRef.current = {
        onUndo: opts.onUndo,
        onCommit: opts.onCommit,
      };

      if (opts.onUndo) {
        const secs = opts.undoSeconds ?? 5;
        setToast({
          id,
          message: opts.message,
          undoLabel: opts.undoLabel ?? "Hoàn tác",
          secondsLeft: secs,
        });
        timerRef.current = setInterval(() => {
          setToast((cur) => {
            if (!cur || cur.id !== id) return cur;
            const next = (cur.secondsLeft ?? 1) - 1;
            if (next <= 0) {
              clearActive(true);
              return null;
            }
            return { ...cur, secondsLeft: next };
          });
        }, 1000);
      } else {
        setToast({
          id,
          message: opts.message,
          undoLabel: "",
          secondsLeft: null,
        });
        const t = setTimeout(() => {
          setToast((cur) => (cur?.id === id ? null : cur));
          callbacksRef.current = {};
        }, opts.durationMs ?? 2800);
        timerRef.current = t as unknown as ReturnType<typeof setInterval>;
      }
    },
    [clearActive],
  );

  useEffect(() => {
    return () => {
      // Rời layout: commit best-effort nếu còn lệnh đang chờ hết undo.
      clearActive(true);
    };
  }, [clearActive]);

  function handleUndo() {
    const undo = callbacksRef.current.onUndo;
    clearActive(false);
    setToast(null);
    undo?.();
  }

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      {toast ? (
        <div
          className={hideNav ? `${kit.toastWrap} ${kit.toastWrapLow}` : kit.toastWrap}
          role="status"
          aria-live="polite"
        >
          <div key={toast.id} className={kit.toast}>
            <span className={kit.toastMsg}>
              <span className={kit.toastCheck} aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </span>
              <span>{toast.message}</span>
            </span>
            {toast.secondsLeft != null ? (
              <button type="button" className={kit.toastUndo} onClick={handleUndo}>
                {toast.undoLabel} ({toast.secondsLeft}s)
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}
