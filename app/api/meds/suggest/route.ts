// Proxy nhẹ tra cứu gợi ý tên hoạt chất & hàm lượng chuẩn quốc tế từ NLM RxTerms (miễn phí).
// Yêu cầu đăng nhập; mọi lỗi mạng đều trả danh sách rỗng để không ảnh hưởng việc nhập tay.
import { NextResponse } from "next/server";
import { getMyProfile } from "@/lib/data/profile";
import { parseRxTermsResponse } from "@/lib/medCatalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const profile = await getMyProfile();
  if (!profile) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  if (q.length < 3 || q.length > 60) {
    return NextResponse.json({ items: [] });
  }

  try {
    const endpoint = new URL(
      "https://clinicaltables.nlm.nih.gov/api/rxterms/v3/search",
    );
    endpoint.searchParams.set("terms", q);
    endpoint.searchParams.set("ef", "STRENGTHS_AND_FORMS");
    endpoint.searchParams.set("maxList", "6");

    const res = await fetch(endpoint.toString(), {
      signal: AbortSignal.timeout(3000),
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json({ items: [] });
    }
    const json: unknown = await res.json();
    const items = parseRxTermsResponse(json, 6);
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ items: [] });
  }
}
