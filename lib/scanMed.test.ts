import { describe, expect, it } from "vitest";
import { extractScannedMed, pickFlashModels } from "./scanMed";

describe("scanMed (chọn model Gemini Flash & tách JSON OCR)", () => {
  it("chọn đúng model Flash hỗ trợ generateContent và ưu tiên bản mới ổn định", () => {
    const payload = {
      models: [
        {
          name: "models/gemini-2.5-flash-tts",
          supportedGenerationMethods: ["generateContent"],
        },
        {
          name: "models/gemini-2.5-flash-lite",
          supportedGenerationMethods: ["generateContent"],
        },
        {
          name: "models/gemini-3.5-flash-lite",
          supportedGenerationMethods: ["generateContent"],
        },
        {
          name: "models/gemini-3.8-flash",
          supportedGenerationMethods: ["generateContent"],
        },
        {
          name: "models/text-embedding-004",
          supportedGenerationMethods: ["embedContent"],
        },
      ],
    };

    expect(pickFlashModels(payload)).toEqual([
      "gemini-3.8-flash",
      "gemini-3.5-flash-lite",
      "gemini-2.5-flash-lite",
    ]);
  });

  it("bỏ qua thought part và đọc đúng JSON bọc markdown fence", () => {
    const payload = {
      candidates: [
        {
          content: {
            parts: [
              { thought: true, text: "The box says LERACET 500mg..." },
              {
                text: '```json\n{"name":"Levetiracetam (LERACET) 500mg","appearance":"Viên nén bao phim","unit":"viên"}\n```',
              },
            ],
          },
        },
      ],
    };

    expect(extractScannedMed(payload)).toEqual({
      name: "Levetiracetam (LERACET) 500mg",
      appearance: "Viên nén bao phim",
      unit: "viên",
    });
  });

  it("lọc bỏ unit lạ không thuộc danh sách chuẩn", () => {
    const payload = {
      candidates: [
        {
          content: {
            parts: [
              { text: '{"name":"Paracetamol 500mg","appearance":"","unit":"hộp to"}' },
            ],
          },
        },
      ],
    };
    expect(extractScannedMed(payload)).toEqual({
      name: "Paracetamol 500mg",
      appearance: "",
      unit: "",
    });
  });
});
