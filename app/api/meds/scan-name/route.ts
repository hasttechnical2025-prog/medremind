// Đọc tên thuốc in trên vỏ hộp/vỉ thuốc bằng Gemini Vision (server-only).
// - CHỈ admin đăng nhập mới gọi được.
// - KHÔNG lưu ảnh vào bất kỳ bộ nhớ/Storage nào (xử lý trực tiếp trên RAM rồi bỏ).
// - CHỈ chép lại tên thuốc, dạng bào chế và đơn vị đóng gói in trên vỏ hộp;
//   TUYỆT ĐỐI không gợi ý liều uống, không chẩn đoán, không ghi tên bệnh.
import { NextResponse } from "next/server";
import { getMyProfile } from "@/lib/data/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_B64_CHARS = 3_500_000; // ~2.5 MB ảnh nhị phân
const ALLOWED_UNITS = new Set(["viên", "ống", "gói", "ml", "giọt", "chai", "lọ"]);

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

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      signal: AbortSignal.timeout(20_000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: SYSTEM_PROMPT },
              {
                inlineData: {
                  mimeType,
                  data: imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      return NextResponse.json({ error: "scan_failed" }, { status: 502 });
    }

    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    if (!rawText) {
      return NextResponse.json({ error: "unreadable" }, { status: 422 });
    }

    let parsed: { name?: unknown; appearance?: unknown; unit?: unknown };
    try {
      parsed = JSON.parse(rawText) as {
        name?: unknown;
        appearance?: unknown;
        unit?: unknown;
      };
    } catch {
      return NextResponse.json({ error: "unreadable" }, { status: 422 });
    }

    const name = typeof parsed.name === "string" ? parsed.name.trim().slice(0, 120) : "";
    const appearance =
      typeof parsed.appearance === "string" ? parsed.appearance.trim().slice(0, 100) : "";
    const rawUnit =
      typeof parsed.unit === "string" ? parsed.unit.trim().toLowerCase() : "";
    const unit = ALLOWED_UNITS.has(rawUnit) ? rawUnit : "";

    if (!name) {
      return NextResponse.json({ error: "not_found" }, { status: 422 });
    }

    return NextResponse.json({ name, appearance, unit });
  } catch {
    return NextResponse.json({ error: "scan_failed" }, { status: 502 });
  }
}
