// Hàm thuần xử lý chọn model Gemini Flash khả dụng và trích xuất JSON kết quả OCR hộp thuốc.
// Tách riêng khỏi route để dễ kiểm thử đơn vị (Vitest) và tránh cứng nhắc tên model theo thời gian.

const ALLOWED_UNITS = new Set(["viên", "ống", "gói", "ml", "giọt", "chai", "lọ"]);

export interface ScannedMedResult {
  name: string;
  appearance: string;
  unit: string;
}

interface ModelEntry {
  name?: unknown;
  supportedGenerationMethods?: unknown;
}

/**
 * Từ phản hồi GET /v1beta/models của Gemini API, chọn ra danh sách các model Flash
 * hỗ trợ generateContent (bỏ model audio/tts/image-gen/embedding/thinking-only),
 * sắp xếp ưu tiên bản mới nhất trước.
 */
export function pickFlashModels(modelsPayload: unknown): string[] {
  const list =
    modelsPayload &&
    typeof modelsPayload === "object" &&
    Array.isArray((modelsPayload as { models?: unknown }).models)
      ? ((modelsPayload as { models: ModelEntry[] }).models)
      : [];

  const candidates: string[] = [];
  for (const item of list) {
    if (typeof item?.name !== "string") continue;
    const methods = Array.isArray(item.supportedGenerationMethods)
      ? item.supportedGenerationMethods
      : [];
    if (!methods.includes("generateContent")) continue;

    const id = item.name.replace(/^models\//, "").trim();
    const lower = id.toLowerCase();
    if (!lower.startsWith("gemini-")) continue;
    if (!lower.includes("flash")) continue;
    // Loại các model chuyên biệt không dùng cho OCR text+image -> JSON
    if (
      /(tts|audio|live|image|embed|vision-only|thinking|exp|robotics|computer-use)/i.test(
        lower,
      )
    ) {
      continue;
    }
    candidates.push(id);
  }

  // Sắp xếp: ưu tiên phiên bản số lớn hơn (vd 3.8 > 3.5 > 2.5 > 2.0), bản ổn định (không -preview) trước, flash trước flash-lite.
  function score(id: string): [number, number, number, number] {
    const m = /^gemini-(\d+)(?:\.(\d+))?/i.exec(id);
    const major = m ? Number(m[1]) : 0;
    const minor = m && m[2] ? Number(m[2]) : 0;
    const isStable = /preview|latest/i.test(id) ? 0 : 1;
    const isStandardFlash = /lite/i.test(id) ? 0 : 1;
    return [major, minor, isStable, isStandardFlash];
  }

  const unique = [...new Set(candidates)];
  unique.sort((a, b) => {
    const sa = score(a);
    const sb = score(b);
    for (let i = 0; i < sa.length; i++) {
      if (sa[i] !== sb[i]) return sb[i] - sa[i];
    }
    return a.localeCompare(b);
  });

  return unique.slice(0, 4);
}

/**
 * Trích xuất kết quả JSON từ phản hồi generateContent của Gemini.
 * Bỏ qua các part suy nghĩ nội bộ (`thought: true`) và gỡ khối markdown ```json ... ``` nếu có.
 */
export function extractScannedMed(geminiPayload: unknown): ScannedMedResult | null {
  const parts =
    geminiPayload &&
    typeof geminiPayload === "object" &&
    Array.isArray(
      (geminiPayload as { candidates?: { content?: { parts?: unknown[] } }[] })
        .candidates?.[0]?.content?.parts,
    )
      ? ((
          geminiPayload as {
            candidates: {
              content: { parts: { text?: unknown; thought?: unknown }[] };
            }[];
          }
        ).candidates[0].content.parts)
      : [];

  // Ưu tiên các part không phải thought; fallback sang mọi part có text nếu model không gắn cờ rõ.
  const answerTexts = parts
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text as string);
  const raw = (
    answerTexts.length
      ? answerTexts
      : parts.filter((p) => typeof p.text === "string").map((p) => p.text as string)
  )
    .join("\n")
    .trim();

  if (!raw) return null;

  // Gỡ fence markdown và tìm cặp dấu { ... } đầu tiên
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;

  let parsed: { name?: unknown; appearance?: unknown; unit?: unknown };
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1)) as {
      name?: unknown;
      appearance?: unknown;
      unit?: unknown;
    };
  } catch {
    return null;
  }

  const name =
    typeof parsed.name === "string" ? parsed.name.trim().slice(0, 120) : "";
  const appearance =
    typeof parsed.appearance === "string"
      ? parsed.appearance.trim().slice(0, 100)
      : "";
  const rawUnit =
    typeof parsed.unit === "string" ? parsed.unit.trim().toLowerCase() : "";
  const unit = ALLOWED_UNITS.has(rawUnit) ? rawUnit : "";

  return { name, appearance, unit };
}
