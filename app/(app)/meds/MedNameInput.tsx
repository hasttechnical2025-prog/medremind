"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  searchLocalMeds,
  type MedSuggestion,
  type MedSuggestionSource,
} from "@/lib/medCatalog";
import Icon from "../Icon";
import { useToast } from "../ui";
import s from "./meds.module.css";

const SOURCE_LABEL: Record<MedSuggestionSource, string> = {
  family: "Trong nhà",
  catalog: "Phổ biến",
  rxnorm: "Quốc tế",
};

/** Nén ảnh từ điện thoại về cạnh dài tối đa 1280px (JPEG 0.82) trước khi gửi đọc chữ (không lưu file). */
async function compressImageToBase64(
  file: File,
): Promise<{ imageBase64: string; mimeType: string }> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("img_load"));
      el.src = bitmapUrl;
    });

    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas_ctx");
    ctx.drawImage(img, 0, 0, w, h);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    const comma = dataUrl.indexOf(",");
    return {
      imageBase64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
      mimeType: "image/jpeg",
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export default function MedNameInput({
  value,
  onChange,
  knownNames,
  onScanFill,
}: {
  value: string;
  onChange: (next: string) => void;
  knownNames: string[];
  onScanFill?: (data: { name: string; appearance?: string; unit?: string }) => void;
}) {
  const [focused, setFocused] = useState(false);
  const [remoteItems, setRemoteItems] = useState<MedSuggestion[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [scanning, setScanning] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { showToast } = useToast();

  // Tầng 1 (thuốc trong nhà) + Tầng 2 (từ điển VN): 0ms tức thì
  const localItems = useMemo(
    () => searchLocalMeds(value, knownNames, 8),
    [value, knownNames],
  );

  // Tầng 3 (RxTerms quốc tế miễn phí): chỉ gọi khi gõ >= 3 ký tự & kết quả nội bộ ít (< 5)
  useEffect(() => {
    const q = value.trim();
    if (!focused || q.length < 3 || localItems.length >= 5) {
      setRemoteItems([]);
      setLoadingRemote(false);
      return;
    }

    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingRemote(true);
      try {
        const res = await fetch(
          `/api/meds/suggest?q=${encodeURIComponent(q)}`,
          { signal: ctrl.signal, cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { items?: MedSuggestion[] };
        if (!ctrl.signal.aborted) {
          setRemoteItems(Array.isArray(data.items) ? data.items : []);
        }
      } catch {
        if (!ctrl.signal.aborted) setRemoteItems([]);
      } finally {
        if (!ctrl.signal.aborted) setLoadingRemote(false);
      }
    }, 320);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [value, focused, localItems.length]);

  // Gộp kết quả 3 tầng, chống trùng và bỏ qua mục trùng khít với chữ đang nhập
  const merged = useMemo(() => {
    const curLower = value.trim().toLowerCase();
    const seen = new Set<string>();
    const out: MedSuggestion[] = [];
    for (const item of [...localItems, ...remoteItems]) {
      const k = item.label.toLowerCase();
      if (seen.has(k) || k === curLower) continue;
      seen.add(k);
      out.push(item);
      if (out.length >= 8) break;
    }
    return out;
  }, [localItems, remoteItems, value]);

  function handlePick(label: string) {
    if (blurTimer.current) clearTimeout(blurTimer.current);
    onChange(label);
    setFocused(false);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setScanning(true);
    setFocused(false);
    try {
      const payload = await compressImageToBase64(file);
      const res = await fetch("/api/meds/scan-name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        name?: string;
        appearance?: string;
        unit?: string;
        error?: string;
      };
      if (!res.ok) {
        if (data.error === "not_configured") {
          showToast("Chưa bật quét hộp thuốc (thiếu khóa AI trên máy chủ).");
        } else if (data.error === "invalid_key") {
          showToast("Khóa AI không hợp lệ hoặc chưa bật quyền. Kiểm tra lại trên Vercel.");
        } else if (data.error === "quota_exceeded") {
          showToast("Khóa AI đang hết hạn mức miễn phí, thử lại sau ít phút.");
        } else if (data.error === "timeout") {
          showToast("Đọc ảnh quá lâu. Kiểm tra mạng và thử lại.");
        } else if (data.error === "not_found" || data.error === "unreadable") {
          showToast("Chưa đọc được tên thuốc. Chụp rõ mặt chính vỏ hộp hơn nhé.");
        } else {
          showToast("Quét vỏ hộp thất bại. Thử lại hoặc gõ tay.");
        }
        return;
      }
      if (data.name) {
        onChange(data.name);
        onScanFill?.({
          name: data.name,
          appearance: data.appearance,
          unit: data.unit,
        });
        showToast("Đã điền tên thuốc từ vỏ hộp — kiểm tra lại trước khi lưu.");
      }
    } catch {
      showToast("Không đọc được ảnh. Thử chụp lại hoặc chọn ảnh khác.");
    } finally {
      setScanning(false);
    }
  }

  const showDropdown = focused && (merged.length > 0 || loadingRemote);

  return (
    <div className={s.nameBox}>
      <div className={s.nameInputWrap}>
        <input
          className={s.nameInput}
          name="name"
          placeholder="Ví dụ: Amlodipine 5mg"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => {
            if (blurTimer.current) clearTimeout(blurTimer.current);
            setFocused(true);
          }}
          onBlur={() => {
            blurTimer.current = setTimeout(() => setFocused(false), 160);
          }}
          autoComplete="off"
          required
        />
        <button
          type="button"
          className={s.scanBtn}
          onClick={() => fileRef.current?.click()}
          disabled={scanning}
          aria-label="Chụp vỏ hộp thuốc để điền tên"
          title="Chụp vỏ hộp thuốc"
        >
          {scanning ? <span className={s.scanSpin} aria-hidden="true" /> : <Icon name="camera" />}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className={s.hiddenFile}
          onChange={handleFileChange}
          tabIndex={-1}
          aria-hidden="true"
        />
      </div>

      {scanning ? (
        <span className={s.scanStatus}>Đang đọc tên thuốc trên vỏ hộp…</span>
      ) : null}

      {showDropdown ? (
        <div className={s.suggestMenu} role="listbox" aria-label="Gợi ý tên thuốc">
          {merged.map((item) => (
            <button
              key={`${item.source}-${item.label}`}
              type="button"
              role="option"
              aria-selected={false}
              className={s.suggestRow}
              onMouseDown={(e) => {
                e.preventDefault();
                handlePick(item.label);
              }}
              onClick={() => handlePick(item.label)}
            >
              <span className={s.suggestText}>{item.label}</span>
              <span
                className={
                  item.source === "family"
                    ? `${s.suggestTag} ${s.suggestTagFam}`
                    : s.suggestTag
                }
              >
                {SOURCE_LABEL[item.source]}
              </span>
            </button>
          ))}
          {loadingRemote ? (
            <div className={s.suggestLoading}>Đang tìm thêm tên chuẩn quốc tế…</div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
