// Đọc tên thuốc in trên vỏ hộp/vỉ thuốc bằng Gemini Vision (server-only).
// - CHỈ admin đăng nhập mới gọi được.
// - KHÔNG lưu ảnh vào bất kỳ bộ nhớ/Storage nào (xử lý trực tiếp trên RAM rồi bỏ).
// - CHỈ chép lại tên thuốc, dạng bào chế và đơn vị đóng gói in trên vỏ hộp;
//   TUYỆT ĐỐI không gợi ý liều uống, không chẩn đoán, không ghi tên bệnh.
import { NextResponse } from "next/server";
import { getMyProfile } from "@/lib/data/profile";
import { extractScannedMed, pickFlashModels } from "@/lib/scanMed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_B64_CHARS = 3_500_000; // ~2.5 MB ảnh nhị phân
const FALLBACK_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
];

const SYSTEM_PROMPT = [
  "Bạn là công cụ OCR đọc chữ in trên vỏ hộp, vỉ hoặc nhãn thuốc tại Việt Nam.",
  "CHỈ trích xuất thông tin nhìn thấy rõ trên ảnh và trả về JSON đúng cấu trúc:",
  '{ "name": string, "appearance": string, "unit": string }',
  "Quy tắc bắt buộc:",
  "- name: tên thuốc + hàm lượng in trên vỏ hộp. Nếu thấy cả hoạt chất và tên biệt dược, ưu tiên ghi 'Hoạt chất (Tên biệt dược) Hàm lượng' (ví dụ 'Levetiracetam (LERACET) 500mg' hoặc 'Sắt III hydroxyl (POLYHEMA)'). Bỏ tên hãng sản xuất, khẩu hiệu quảng cáo, công dụng/bệnh lý.",
  "- appearance: dạng bào chế ngắn gọn nếu in rõ trên hộp (ví dụ 'Viên nén bao phim', 'Ống uống 10ml', 'Viên nang mềm'). Nếu không thấy rõ, trả chuỗi rỗng \"\".",
  "- unit: đúng 1 từ đơn vị đếm trong danh sách [viên, ống, gói, ml, giọt, chai, lọ] nếu xác định chắc chắn từ vỏ hộp; nếu không chắc trả \"\".",
  "- TUYỆT ĐỐI không gợi ý liều dùng, không ghi tên bệnh/chẩn đoán, không bịa thông tin không có trên ảnh.",
  "- Nếu ảnh không phải hộp/vỉ/nhãn thuốc hoặc quá mờ không đọc được tên thuốc, trả về name là \"\".",
].join("\n");

// Đệm danh sách model khả dụng trong 1 giờ để không tốn thêm 1 request mỗi lần chụp.
let cachedModels: { at: number; list: string[] } | null = null;
const CACHE_TTL_MS = 60 * 60 * 1000;

async function getCandidateModels(apiKey: string): Promise<{
  models: string[];
  authFailed: boolean;
}> {
  const pinned = process.env.GEMINI_MODEL?.trim();
  if (pinned) return { models: [pinned], authFailed: false };

  if (cachedModels && Date.now() - cachedModels.at < CACHE_TTL_MS) {
    return { models: cachedModels.list, authFailed: false };
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(5000), cache: "no-store" },
    );
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      const txt = await res.text().catch(() => "");
      console.error("scan_models_auth_error", res.status, txt.slice(0, 200));
      return { models: [], authFailed: true };
    }
    if (res.ok) {
      const json: unknown = await res.json();
      const found = pickFlashModels(json);
      if (found.length > 0) {
        cachedModels = { at: Date.now(), list: found };
        return { models: found, authFailed: false };
      }
    }
  } catch (err) {
    console.error("scan_models_list_error", err instanceof Error ? err.message : "unknown");
  }

  return { models: FALLBACK_MODELS, authFailed: false };
}

export async function POST(req: Request) {
  const profile = await getMyProfile();
  if (!profile) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }
  if (profile.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ error: "not_configured" }, { status: 503 });
  }

  let body: { imageBase64?: unknown; mimeType?: unknown };
  try {
    body = (await req.json()) as { imageBase64?: unknown; mimeType?: unknown };
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
  const imageBase64 =
    typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";

  if (!ALLOWED_MIMES.has(mimeType) || !imageBase64 || imageBase64.length > MAX_B64_CHARS) {
    return NextResponse.json({ error: "invalid_image" }, { status: 400 });
  }

  const { models, authFailed } = await getCandidateModels(apiKey);
  if (authFailed) {
    return NextResponse.json({ error: "invalid_key" }, { status: 502 });
  }

  let lastStatus = 0;
  let lastDetail = "";
  let sawQuota = false;
  let sawAuth = false;
  let sawTimeout = false;

  // Tối đa 2 model Flash đầu tiên, mỗi model tối đa 12s để luôn nằm gọn trong maxDuration = 30s.
  for (const model of models.slice(0, 2)) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const generationConfig: Record<string, unknown> = {
        responseMimeType: "application/json",
      };
      if (/^gemini-2\.5/i.test(model)) {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      }

      const res = await fetch(url, {
        method: "POST",
        signal: AbortSignal.timeout(12_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents: [
            {
              role: "user",
              parts: [
                { text: "Đọc tên thuốc, dạng bào chế và đơn vị in trên vỏ hộp trong ảnh này." },
                { inlineData: { mimeType, data: imageBase64 } },
              ],
            },
          ],
          generationConfig,
        }),
      });

      if (!res.ok) {
        lastStatus = res.status;
        const errText = await res.text().catch(() => "");
        let errCode = "";
        try {
          const parsedErr = JSON.parse(errText) as { error?: { status?: string } };
          errCode = parsedErr.error?.status ?? "";
        } catch {
          errCode = "";
        }
        lastDetail = `${model}:${res.status}${errCode ? `:${errCode}` : ""}`;
        console.error("scan_gemini_error", lastDetail, errText.slice(0, 240));
        if (res.status === 429) {
          sawQuota = true;
          continue;
        }
        if (
          res.status === 401 ||
          res.status === 403 ||
          (res.status === 400 && /API_KEY_INVALID|API key not valid/i.test(errText))
        ) {
          sawAuth = true;
          break;
        }
        continue;
      }

      const json: unknown = await res.json();
      const extracted = extractScannedMed(json);
      if (!extracted) {
        console.error("scan_parse_failed", model);
        return NextResponse.json({ error: "unreadable", detail: model }, { status: 422 });
      }
      if (!extracted.name) {
        return NextResponse.json({ error: "not_found", detail: model }, { status: 422 });
      }
      return NextResponse.json(extracted);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "unknown";
      lastDetail = `${model}:${err instanceof Error ? err.name : "err"}`;
      console.error("scan_fetch_error", model, msg);
      if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
        sawTimeout = true;
      }
    }
  }

  if (sawAuth) {
    return NextResponse.json({ error: "invalid_key", detail: lastDetail }, { status: 502 });
  }
  if (sawQuota) {
    return NextResponse.json({ error: "quota_exceeded", detail: lastDetail }, { status: 429 });
  }
  if (sawTimeout) {
    return NextResponse.json({ error: "timeout", detail: lastDetail }, { status: 504 });
  }
  return NextResponse.json(
    { error: "scan_failed", code: lastStatus || undefined, detail: lastDetail || undefined },
    { status: 502 },
  );
}
