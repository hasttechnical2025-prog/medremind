import { describe, it, expect } from "vitest";
import {
  buildMedEditHref,
  buildRxHref,
  resolveMedReturnTo,
  resolveSubNav,
  safeReturnTo,
} from "./nav";

describe("resolveSubNav", () => {
  it("Sửa thuốc mở từ Hồ sơ người uống -> quay lại đúng /meds?p=...", () => {
    const nav = resolveSubNav("/meds/med-1", { p: "p-1" });
    expect(nav.title).toBe("Sửa thuốc");
    expect(nav.backHref).toBe("/meds?p=p-1");
  });

  it("Sửa thuốc mở từ Chi tiết đơn -> quay lại đúng /meds/rx/...", () => {
    const nav = resolveSubNav("/meds/med-1", { rx: "rx-1", p: "p-1" });
    expect(nav.backHref).toBe("/meds/rx/rx-1?p=p-1");
  });

  it("Sửa thuốc mở từ Theo dõi thuốc (có hoặc không lọc người) -> quay lại đúng /meds/stock", () => {
    expect(resolveSubNav("/meds/med-1", { from: "stock" }).backHref).toBe("/meds/stock");
    expect(resolveSubNav("/meds/med-1", { from: "stock", p: "p-1" }).backHref).toBe(
      "/meds/stock?p=p-1",
    );
  });

  it("Thêm thuốc vào đơn -> nút Hủy góc trên trái quay lại đúng Chi tiết đơn (khớp nút Hủy đáy)", () => {
    expect(resolveSubNav("/meds/new", { p: "p-1", rx: "rx-1" }).backHref).toBe(
      "/meds/rx/rx-1?p=p-1",
    );
    expect(resolveSubNav("/meds/new", { p: "p-1" }).backHref).toBe("/meds?p=p-1");
  });

  it("Chi tiết đơn -> luôn quay lại Hồ sơ người uống (không dùng router.back vào /meds/rx/new)", () => {
    expect(resolveSubNav("/meds/rx/rx-1", { p: "p-1" })).toEqual({
      backLabel: "Hồ sơ",
      backHref: "/meds?p=p-1",
      title: "Chi tiết đơn",
    });
    expect(resolveSubNav("/meds/rx/rx-1", {})).toEqual({
      backLabel: "Người uống",
      backHref: "/meds",
      title: "Chi tiết đơn",
    });
  });
});

describe("buildMedEditHref / buildRxHref / resolveMedReturnTo", () => {
  it("tạo đúng URL ngữ cảnh nguồn", () => {
    expect(buildRxHref("rx-1", "p-1")).toBe("/meds/rx/rx-1?p=p-1");
    expect(buildMedEditHref("m-1", { p: "p-1" })).toBe("/meds/m-1?p=p-1");
    expect(buildMedEditHref("m-1", { rx: "rx-1", p: "p-1" })).toBe(
      "/meds/m-1?rx=rx-1&p=p-1",
    );
    expect(buildMedEditHref("m-1", { from: "stock", p: "p-1" })).toBe(
      "/meds/m-1?from=stock&p=p-1",
    );
  });

  it("resolveMedReturnTo ưu tiên nguồn mở và fallback về hồ sơ người uống", () => {
    expect(resolveMedReturnTo({ from: "stock" }, { personId: "p-1" })).toBe("/meds/stock");
    expect(resolveMedReturnTo({ from: "stock", p: "p-1" }, { personId: "p-1" })).toBe(
      "/meds/stock?p=p-1",
    );
    expect(resolveMedReturnTo({ rx: "rx-1" }, { personId: "p-1" })).toBe(
      "/meds/rx/rx-1?p=p-1",
    );
    expect(resolveMedReturnTo({}, { personId: "p-1" })).toBe("/meds?p=p-1");
    expect(resolveMedReturnTo({}, { personId: "p-1", rxId: "rx-1" })).toBe(
      "/meds/rx/rx-1?p=p-1",
    );
  });

  it("safeReturnTo chỉ chấp nhận đường dẫn nội bộ /meds", () => {
    expect(safeReturnTo("/meds/stock?p=p-1")).toBe("/meds/stock?p=p-1");
    expect(safeReturnTo("/meds?p=p-1")).toBe("/meds?p=p-1");
    expect(safeReturnTo("https://evil.example")).toBeNull();
    expect(safeReturnTo("//evil.example")).toBeNull();
    expect(safeReturnTo("/account")).toBeNull();
  });
});
