// API xuất file PDF báo cáo tuân thủ dùng thuốc (M4 - docs/07-V1.5-SPEC.md).
// Dùng createClient() theo phiên đăng nhập hiện tại -> Supabase RLS tự chặn quyền truy cập:
// Admin xem cả nhà, Người theo dõi xem người được gán, Người dùng thuốc xem chính mình.
// Không dùng Supabase Storage: sinh PDF trực tiếp trên bộ nhớ và trả về tải xuống.
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getReportDoses } from "@/lib/data/doses";
import {
  buildComplianceReport,
  parseReportRange,
  reportWindow,
} from "@/lib/report";
import {
  buildReportFilename,
  renderComplianceReportPdf,
} from "@/lib/reportPdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }

  const url = new URL(req.url);
  const personId = url.searchParams.get("personId") ?? "";
  if (!UUID_RE.test(personId)) {
    return NextResponse.json({ error: "invalid_person" }, { status: 400 });
  }
  const range = parseReportRange(url.searchParams.get("range"));

  // RLS đảm bảo chỉ đọc được người thuộc quyền xem của tài khoản hiện tại.
  const { data: person } = await supabase
    .from("mr_people")
    .select("id, display_name")
    .eq("id", personId)
    .maybeSingle();

  if (!person) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const now = new Date();
  const win = reportWindow(range, now);
  const doses = await getReportDoses(
    supabase,
    person.id,
    win.startUTC,
    win.endUTC,
  );

  const report = buildComplianceReport({
    personId: person.id,
    personName: (person as { id: string; display_name: string }).display_name,
    range,
    doses,
    now,
  });

  const appName = process.env.NEXT_PUBLIC_APP_NAME || "MedRemind";
  const pdfBytes = await renderComplianceReportPdf(report, appName);
  const filename = buildReportFilename(report);

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
