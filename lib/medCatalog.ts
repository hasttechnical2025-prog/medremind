// Từ điển gợi ý tên thuốc phổ biến tại Việt Nam + chuẩn hóa kết quả RxTerms (NLM).
// Chỉ hỗ trợ GỢI Ý TÊN THUỐC để giảm gõ tay; không tư vấn liều hay chẩn đoán.

export type MedSuggestionSource = "family" | "catalog" | "rxnorm";

export interface MedSuggestion {
  label: string;
  source: MedSuggestionSource;
}

/** Danh mục thuốc & thực phẩm bổ sung phổ biến tại Việt Nam (không gắn tên bệnh). */
export const VN_MED_CATALOG: readonly string[] = [
  // Tim mạch & huyết áp
  "Amlodipine 5mg",
  "Amlodipine 10mg",
  "Amlodipine (Amlor) 5mg",
  "Losartan 50mg",
  "Losartan 100mg",
  "Losartan (Cozaar) 50mg",
  "Valsartan 80mg",
  "Valsartan 160mg",
  "Telmisartan 40mg",
  "Telmisartan 80mg",
  "Telmisartan (Micardis) 40mg",
  "Irbesartan 150mg",
  "Irbesartan 300mg",
  "Perindopril (Coversyl) 5mg",
  "Perindopril (Coversyl) 10mg",
  "Coversyl Plus 5mg/1.25mg",
  "Enalapril 5mg",
  "Enalapril 10mg",
  "Lisinopril 10mg",
  "Captopril 25mg",
  "Bisoprolol (Concor) 2.5mg",
  "Bisoprolol (Concor) 5mg",
  "Concor Cor 2.5mg",
  "Metoprolol (Betaloc ZOK) 25mg",
  "Metoprolol (Betaloc ZOK) 50mg",
  "Nebivolol (Nebilet) 5mg",
  "Carvedilol 6.25mg",
  "Carvedilol 12.5mg",
  "Nifedipine (Adalat LA) 30mg",
  "Indapamide (Natrilix SR) 1.5mg",
  "Furosemide 40mg",
  "Spironolactone 25mg",
  "Aspirin 81mg",
  "Aspirin pH8 81mg",
  "Clopidogrel (Plavix) 75mg",
  "Rivaroxaban (Xarelto) 15mg",
  "Rivaroxaban (Xarelto) 20mg",
  "Apixaban (Eliquis) 2.5mg",
  "Apixaban (Eliquis) 5mg",
  "Trimetazidine (Vastarel MR) 35mg",
  "Ivabradine (Procoralan) 5mg",
  "Digoxin 0.25mg",
  "Amiodarone (Cordarone) 200mg",

  // Mỡ máu
  "Atorvastatin (Lipitor) 10mg",
  "Atorvastatin (Lipitor) 20mg",
  "Atorvastatin 40mg",
  "Rosuvastatin (Crestor) 10mg",
  "Rosuvastatin (Crestor) 20mg",
  "Simvastatin 20mg",
  "Fenofibrate (Lipanthyl) 145mg",
  "Fenofibrate (Lipanthyl) 200mg",
  "Ezetimibe 10mg",

  // Đường huyết & nội tiết
  "Metformin (Glucophage) 500mg",
  "Metformin (Glucophage) 850mg",
  "Metformin (Glucophage) 1000mg",
  "Glucophage XR 500mg",
  "Glucophage XR 750mg",
  "Gliclazide (Diamicron MR) 30mg",
  "Gliclazide (Diamicron MR) 60mg",
  "Glimepiride (Amaryl) 2mg",
  "Glimepiride (Amaryl) 4mg",
  "Sitagliptin (Januvia) 100mg",
  "Janumet 50mg/500mg",
  "Janumet 50mg/1000mg",
  "Vildagliptin (Galvus) 50mg",
  "Galvus Met 50mg/500mg",
  "Empagliflozin (Jardiance) 10mg",
  "Empagliflozin (Jardiance) 25mg",
  "Dapagliflozin (Forxiga) 10mg",
  "Acarbose (Glucobay) 50mg",
  "Levothyroxine (Levothyrox) 25mcg",
  "Levothyroxine (Levothyrox) 50mcg",
  "Levothyroxine (Levothyrox) 100mcg",
  "Methimazole (Thyrozol) 5mg",
  "Allopurinol 100mg",
  "Allopurinol 300mg",
  "Febuxostat 40mg",
  "Colchicine 1mg",

  // Thần kinh
  "Levetiracetam 250mg",
  "Levetiracetam 500mg",
  "Levetiracetam (Keppra) 500mg",
  "Levetiracetam (LERACET) 500mg",
  "Sodium Valproate (Depakine Chrono) 500mg",
  "Carbamazepine (Tegretol) 200mg",
  "Oxcarbazepine (Trileptal) 300mg",
  "Lamotrigine (Lamictal) 50mg",
  "Lamotrigine (Lamictal) 100mg",
  "Topiramate 50mg",
  "Gabapentin 300mg",
  "Pregabalin (Lyrica) 75mg",
  "Pregabalin (Lyrica) 150mg",
  "Piracetam 800mg",
  "Citicoline 500mg",
  "Ginkgo Biloba (Tanakan) 40mg",
  "Cinnarizine 25mg",
  "Betahistine (Betaserc) 16mg",
  "Betahistine (Betaserc) 24mg",
  "Flunarizine 5mg",
  "Donepezil 5mg",
  "Memantine 10mg",
  "Levodopa / Benserazide (Madopar) 250mg",

  // Giảm đau, hạ sốt, kháng viêm
  "Paracetamol 500mg",
  "Hapacol 250mg",
  "Hapacol 500mg",
  "Hapacol Extra",
  "Panadol 500mg",
  "Panadol Extra",
  "Efferalgan 500mg",
  "Tylenol 500mg",
  "Ibuprofen 200mg",
  "Ibuprofen 400mg",
  "Diclofenac (Voltaren) 50mg",
  "Meloxicam (Mobic) 7.5mg",
  "Celecoxib (Celebrex) 200mg",
  "Etoricoxib (Arcoxia) 60mg",
  "Etoricoxib (Arcoxia) 90mg",
  "Methylprednisolone (Medrol) 4mg",
  "Methylprednisolone (Medrol) 16mg",
  "Prednisolone 5mg",
  "Alpha Choay",
  "Eperisone (Myonal) 50mg",
  "Glucosamine 1500mg",

  // Dạ dày & tiêu hóa
  "Omeprazole 20mg",
  "Esomeprazole (Nexium) 20mg",
  "Esomeprazole (Nexium) 40mg",
  "Pantoprazole 40mg",
  "Rabeprazole (Pariet) 20mg",
  "Lansoprazole 30mg",
  "Famotidine 20mg",
  "Phosphalugel",
  "Gaviscon",
  "Yumangel",
  "Sucralfate 1g",
  "Domperidone (Motilium) 10mg",
  "Itopride 50mg",
  "Trimebutine 100mg",
  "Drotaverine (No-Spa) 40mg",
  "Smecta",
  "Berberin",
  "Loperamide 2mg",
  "Enterogermina",
  "Bioflora",
  "Men vi sinh Biogaia",
  "Oresol",
  "Duphalac",
  "Macrogol (Forlax) 10g",
  "Ursodeoxycholic acid (Ursolvan) 200mg",

  // Hô hấp & dị ứng
  "Cetirizine 10mg",
  "Levocetirizine 5mg",
  "Loratadine 10mg",
  "Desloratadine (Aerius) 5mg",
  "Fexofenadine (Telfast) 60mg",
  "Fexofenadine (Telfast) 180mg",
  "Chlorpheniramine 4mg",
  "Montelukast (Singulair) 4mg",
  "Montelukast (Singulair) 5mg",
  "Montelukast (Singulair) 10mg",
  "Acetylcysteine (Acemuc) 200mg",
  "Ambroxol 30mg",
  "Bromhexine 8mg",
  "Salbutamol (Ventolin)",
  "Budesonide / Formoterol (Symbicort)",
  "Fluticasone / Salmeterol (Seretide)",
  "Nước muối sinh lý 0.9%",

  // Kháng sinh thường gặp
  "Amoxicillin 500mg",
  "Augmentin 625mg",
  "Augmentin 1g",
  "Cefuroxime (Zinnat) 250mg",
  "Cefuroxime (Zinnat) 500mg",
  "Cefixime 200mg",
  "Cefdinir 300mg",
  "Cephalexin 500mg",
  "Azithromycin 250mg",
  "Azithromycin 500mg",
  "Clarithromycin 500mg",
  "Ciprofloxacin 500mg",
  "Levofloxacin 500mg",
  "Metronidazole 250mg",
  "Metronidazole 500mg",

  // Vitamin, sắt, khoáng chất & bổ sung
  "Sắt III hydroxyl (POLYHEMA)",
  "Sắt Ferrovit",
  "Sắt Tardyferon B9",
  "Acid folic 5mg",
  "Vitamin C 500mg",
  "Vitamin D3",
  "Vitamin D3 + K2",
  "Vitamin B1",
  "Vitamin B6",
  "Vitamin B12",
  "Vitamin 3B",
  "Neurobion",
  "Magie B6",
  "Canxi + Vitamin D3",
  "Canxi Corbiere 10ml",
  "Kẽm (Zinc)",
  "Omega 3",
  "Coenzyme Q10",
  "Enervon C",
  "Berocca",
  "Pharmaton",
  "Elevit",
  "Blackmores",
  "Tamsulosin (Harnal Ocas) 0.4mg",
];

/** Bỏ dấu tiếng Việt và chuẩn hóa chữ thường để tìm kiếm nhanh. */
export function normalizeSearch(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Tìm gợi ý nội bộ (0ms): ưu tiên thuốc đã từng nhập trong gia đình -> từ điển VN.
 * Chống trùng không phân biệt hoa thường.
 */
export function searchLocalMeds(
  query: string,
  familyNames: readonly string[] = [],
  limit = 8,
): MedSuggestion[] {
  const q = normalizeSearch(query);
  if (!q) {
    // Khi ô còn trống, gợi ý nhẹ các thuốc đã từng dùng trong nhà (tối đa 5).
    const seen = new Set<string>();
    const out: MedSuggestion[] = [];
    for (const name of familyNames) {
      const clean = name.trim();
      const key = clean.toLowerCase();
      if (!clean || seen.has(key)) continue;
      seen.add(key);
      out.push({ label: clean, source: "family" });
      if (out.length >= Math.min(limit, 5)) break;
    }
    return out;
  }

  const seen = new Set<string>();
  const famStarts: MedSuggestion[] = [];
  const famContains: MedSuggestion[] = [];
  const catStarts: MedSuggestion[] = [];
  const catContains: MedSuggestion[] = [];

  for (const name of familyNames) {
    const clean = name.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    const norm = normalizeSearch(clean);
    if (norm.startsWith(q)) {
      seen.add(key);
      famStarts.push({ label: clean, source: "family" });
    } else if (norm.includes(q)) {
      seen.add(key);
      famContains.push({ label: clean, source: "family" });
    }
  }

  for (const name of VN_MED_CATALOG) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    const norm = normalizeSearch(name);
    if (norm.startsWith(q)) {
      seen.add(key);
      catStarts.push({ label: name, source: "catalog" });
    } else if (norm.includes(q)) {
      seen.add(key);
      catContains.push({ label: name, source: "catalog" });
    }
  }

  return [...famStarts, ...famContains, ...catStarts, ...catContains].slice(
    0,
    limit,
  );
}

/** Chuẩn hóa tên hoạt chất kiểu Tall-Man của RxTerms ("levETIRAcetam (Oral Pill)" -> "Levetiracetam"). */
function cleanRxBaseName(raw: string): string {
  const stripped = raw.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
  if (!stripped) return "";
  return stripped
    .split(" ")
    .map((word) => {
      // Giữ các hậu tố viết tắt ngắn như XR, SR, ER, CR, LA, MR, B6, B12, D3
      if (/^(XR|SR|ER|CR|LA|MR|DR|EC|HCL|B\d+|D\d+|K\d+)$/i.test(word)) {
        return word.toUpperCase();
      }
      const lower = word.toLowerCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

/** Rút gọn hàm lượng RxTerms ("  500 mg Tab" -> "500mg", "1,000 mg Tab" -> "1000mg"). */
function cleanRxStrength(raw: string): string {
  const m = raw.trim().match(/^([\d,.]+)\s*(mg|mcg|g|ml|iu|%|mg\/ml|mg\/5ml)/i);
  if (!m) return "";
  const num = m[1].replace(/,/g, "");
  const unit = m[2].toLowerCase();
  return `${num}${unit}`;
}

/**
 * Chuyển kết quả JSON của NLM RxTerms API thành danh sách gợi ý tên + hàm lượng sạch.
 * Định dạng trả về từ RxTerms: [count, displayNames[], { STRENGTHS_AND_FORMS: string[][] }, ...]
 */
export function parseRxTermsResponse(
  data: unknown,
  limit = 6,
): MedSuggestion[] {
  if (!Array.isArray(data) || data.length < 3) return [];
  const names = Array.isArray(data[1]) ? (data[1] as unknown[]) : [];
  const extra =
    data[2] && typeof data[2] === "object"
      ? (data[2] as { STRENGTHS_AND_FORMS?: unknown })
      : {};
  const formsList = Array.isArray(extra.STRENGTHS_AND_FORMS)
    ? (extra.STRENGTHS_AND_FORMS as unknown[])
    : [];

  const seen = new Set<string>();
  const out: MedSuggestion[] = [];

  for (let i = 0; i < names.length && out.length < limit; i++) {
    if (typeof names[i] !== "string") continue;
    const base = cleanRxBaseName(names[i] as string);
    if (!base) continue;

    const strengths = Array.isArray(formsList[i])
      ? (formsList[i] as unknown[]).filter((x): x is string => typeof x === "string")
      : [];

    let addedStrength = false;
    for (const s of strengths) {
      const st = cleanRxStrength(s);
      if (!st) continue;
      const label = `${base} ${st}`;
      const key = label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ label, source: "rxnorm" });
      addedStrength = true;
      if (out.length >= limit) break;
    }

    if (!addedStrength && out.length < limit) {
      const key = base.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ label: base, source: "rxnorm" });
      }
    }
  }

  return out;
}
