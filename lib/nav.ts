// Quy tắc điều hướng xác định (deterministic) cho toàn bộ màn con & nút Quay lại / Hủy.
// Không phụ thuộc router.back() (vốn dễ loạn sau redirect(), <Link> lặp hoặc overlayHistory).

export interface SubNavConfig {
  backLabel: string;
  backHref: string;
  title: string;
}

export interface NavQuery {
  p?: string | null;
  rx?: string | null;
  from?: string | null;
}

/** URL tới trang Chi tiết đơn thuốc, luôn kèm ngữ cảnh người uống để nút Quay lại về đúng Hồ sơ. */
export function buildRxHref(rxId: string, personId?: string | null): string {
  return personId
    ? `/meds/rx/${rxId}?p=${encodeURIComponent(personId)}`
    : `/meds/rx/${rxId}`;
}

/** URL tới trang Sửa thuốc, đính kèm nguồn mở để nút Quay lại / Hủy / Lưu về đúng trang trước. */
export function buildMedEditHref(
  medId: string,
  ctx: { p?: string | null; rx?: string | null; from?: "stock" | null } = {},
): string {
  const qs = new URLSearchParams();
  if (ctx.from === "stock") qs.set("from", "stock");
  if (ctx.rx) qs.set("rx", ctx.rx);
  if (ctx.p) qs.set("p", ctx.p);
  const str = qs.toString();
  return str ? `/meds/${medId}?${str}` : `/meds/${medId}`;
}

/** Tính đích quay lại cho màn Thêm/Sửa thuốc từ query nguồn + dữ liệu DB dự phòng. */
export function resolveMedReturnTo(
  query: NavQuery,
  fallback: { personId: string; rxId?: string | null },
): string {
  const p = query.p?.trim() || "";
  const rx = query.rx?.trim() || "";
  if (query.from === "stock") {
    return p ? `/meds/stock?p=${encodeURIComponent(p)}` : "/meds/stock";
  }
  if (rx) {
    return buildRxHref(rx, p || fallback.personId);
  }
  if (fallback.rxId && !p) {
    return buildRxHref(fallback.rxId, fallback.personId);
  }
  return `/meds?p=${encodeURIComponent(p || fallback.personId)}`;
}

/** Kiểm tra đường dẫn return_to gửi qua FormData: chỉ chấp nhận đường dẫn nội bộ /meds... */
export function safeReturnTo(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s.startsWith("/meds")) return null;
  if (s.startsWith("//") || /[\r\n]/.test(s)) return null;
  return s;
}

/** Cấu hình thanh SubNavBar 1 tầng cho mọi màn con — luôn có backHref xác định. */
export function resolveSubNav(pathname: string, query: NavQuery): SubNavConfig {
  const p = query.p?.trim() || null;
  const rx = query.rx?.trim() || null;
  const from = query.from?.trim() || null;

  if (pathname === "/history/report") {
    return { backLabel: "Lịch sử", backHref: "/history", title: "Báo cáo tuân thủ" };
  }
  if (pathname === "/account/admin") {
    return { backLabel: "Tài khoản", backHref: "/account", title: "Quản trị gia đình" };
  }
  if (pathname === "/meds" && p) {
    return { backLabel: "Người uống", backHref: "/meds", title: "Hồ sơ thuốc" };
  }
  if (pathname === "/meds/stock") {
    return { backLabel: "Người uống", backHref: "/meds", title: "Theo dõi thuốc" };
  }
  if (pathname === "/meds/new") {
    const backHref = rx
      ? buildRxHref(rx, p)
      : p
        ? `/meds?p=${encodeURIComponent(p)}`
        : "/meds";
    return { backLabel: "Hủy", backHref, title: "Thêm thuốc" };
  }
  if (pathname === "/meds/rx/new") {
    return {
      backLabel: "Hủy",
      backHref: p ? `/meds?p=${encodeURIComponent(p)}` : "/meds",
      title: "Tạo đơn thuốc",
    };
  }
  if (pathname.startsWith("/meds/rx/")) {
    return {
      backLabel: p ? "Hồ sơ" : "Người uống",
      backHref: p ? `/meds?p=${encodeURIComponent(p)}` : "/meds",
      title: "Chi tiết đơn",
    };
  }
  if (pathname.startsWith("/meds/")) {
    let backHref = "/meds";
    if (from === "stock") {
      backHref = p ? `/meds/stock?p=${encodeURIComponent(p)}` : "/meds/stock";
    } else if (rx) {
      backHref = buildRxHref(rx, p);
    } else if (p) {
      backHref = `/meds?p=${encodeURIComponent(p)}`;
    }
    return { backLabel: "Quay lại", backHref, title: "Sửa thuốc" };
  }
  return { backLabel: "Quay lại", backHref: "/", title: "" };
}
