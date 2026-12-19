"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  searchLocalMeds,
  type MedSuggestion,
  type MedSuggestionSource,
} from "@/lib/medCatalog";
import Icon from "../Icon";
import Sheet from "../Sheet";
import { InsetGroup, InsetRow, useToast } from "../ui";
import s from "./meds.module.css";

const SOURCE_LABEL: Record<MedSuggestionSource, string> = {
  family: "Trong nhà",
  catalog: "Phổ biến",
  rxnorm: "Quốc tế",
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("read_empty"));
    reader.onerror = () => reject(new Error("read_err"));
    reader.readAsDataURL(file);
  });
}

function drawResizedToJpeg(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
): { imageBase64: string; mimeType: string } {
  const maxSide = 1024;
  const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas_ctx");
  ctx.drawImage(source, 0, 0, w, h);

  const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
  const comma = dataUrl.indexOf(",");
  return {
    imageBase64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
    mimeType: "image/jpeg",
  };
}

/** Nén ảnh từ điện thoại về cạnh dài tối đa 1024px (JPEG ~100KB) với 3 lớp dự phòng cho Android/iOS. */
async function compressImageToBase64(
  file: File,
): Promise<{ imageBase64: string; mimeType: string }> {
  // Lớp 1: createImageBitmap (nhanh, ít tốn RAM, tự xử lý xoay EXIF trên điện thoại)
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file);
      try {
        return drawResizedToJpeg(bmp, bmp.width, bmp.height);
      } finally {
        bmp.close();
      }
    } catch {
      // Thử lớp 2 bên dưới
    }
  }

  // Lớp 2: FileReader -> HTMLImageElement -> Canvas
  const dataUrl = await readFileAsDataUrl(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("img_load"));
      el.src = dataUrl;
    });
    return drawResizedToJpeg(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
  } catch {
    // Lớp 3: Nếu trình duyệt không vẽ được canvas nhưng file gốc đã là JPEG/PNG/WebP nhỏ <= 2.4MB thì gửi thẳng
    const mime = file.type.toLowerCase();
    if (
      (mime === "image/jpeg" || mime === "image/png" || mime === "image/webp") &&
      file.size <= 2_400_000
    ) {
      const comma = dataUrl.indexOf(",");
      return {
        imageBase64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
        mimeType: mime,
      };
    }
    throw new Error("unsupported_image");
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
  const [scanMenuOpen, setScanMenuOpen] = useState(false);

  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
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
      let payload: { imageBase64: string; mimeType: string };
      try {
        payload = await compressImageToBase64(file);
      } catch {
        showToast("Định dạng ảnh chưa hỗ trợ. Thử chụp lại hoặc chọn ảnh JPG/PNG.");
        return;
      }

      let res: Response;
      try {
        res = await fetch("/api/meds/scan-name", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } catch {
        showToast("Lỗi mạng khi gửi ảnh. Kiểm tra kết nối và thử lại.");
        return;
      }

      const rawText = await res.text();
      let data: {
        name?: string;
        appearance?: string;
        unit?: string;
        error?: string;
        detail?: string;
      } = {};
      try {
        data = JSON.parse(rawText) as typeof data;
      } catch {
        // Phản hồi không phải JSON (ví dụ 413/500/504 từ máy chủ).
      }

      if (!res.ok) {
        if (data.error === "not_configured") {
          showToast("Chưa bật quét hộp thuốc (thiếu khóa AI trên máy chủ).");
        } else if (data.error === "invalid_key") {
          showToast("Khóa AI không hợp lệ hoặc chưa bật quyền trên Vercel.");
        } else if (data.error === "quota_exceeded") {
          showToast("Khóa AI đang hết hạn mức miễn phí, thử lại sau ít phút.");
        } else if (data.error === "timeout" || res.status === 504) {
          showToast("Đọc ảnh quá lâu (504). Thử lại nhé.");
        } else if (res.status === 413) {
          showToast("Ảnh quá lớn. Thử chụp lại gần hơn.");
        } else if (data.error === "not_found" || data.error === "unreadable") {
          showToast("Chưa đọc được tên thuốc. Chụp rõ mặt chính vỏ hộp hơn nhé.");
        } else {
          const hint = data.detail ? ` (${data.detail})` : ` (HTTP ${res.status})`;
          showToast(`Quét hộp thuốc lỗi${hint}. Thử lại hoặc gõ tay.`);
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
          onClick={() => {
            setFocused(false);
            setScanMenuOpen(true);
          }}
          disabled={scanning}
          aria-label="Quét vỏ hộp thuốc để điền tên"
          title="Quét vỏ hộp thuốc"
        >
          {scanning ? <span className={s.scanSpin} aria-hidden="true" /> : <Icon name="camera" />}
        </button>
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className={s.hiddenFile}
          onChange={handleFileChange}
          tabIndex={-1}
          aria-hidden="true"
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          className={s.hiddenFile}
          onChange={handleFileChange}
          tabIndex={-1}
          aria-hidden="true"
        />
      </div>

      <Sheet
        open={scanMenuOpen}
        onClose={() => setScanMenuOpen(false)}
        title="Quét tên thuốc từ vỏ hộp"
      >
        <InsetGroup>
          <InsetRow
            icon={<Icon name="camera" />}
            iconTone="acc"
            title="Chụp ảnh trực tiếp"
            subtitle="Mở máy ảnh chụp mặt chính vỏ hộp thuốc"
            chevron
            onClick={() => {
              setScanMenuOpen(false);
              cameraRef.current?.click();
            }}
          />
          <InsetRow
            icon={<Icon name="image" />}
            iconTone="mute"
            title="Chọn ảnh từ thư viện"
            subtitle="Dùng ảnh hộp thuốc đã chụp sẵn trên máy"
            chevron
            onClick={() => {
              setScanMenuOpen(false);
              galleryRef.current?.click();
            }}
          />
        </InsetGroup>
      </Sheet>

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
