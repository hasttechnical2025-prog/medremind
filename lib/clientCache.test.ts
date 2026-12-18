import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearCache,
  getCached,
  invalidateCache,
  invalidatePrefix,
  isFresh,
  markStale,
  setCached,
  subscribeCache,
} from "./clientCache";

describe("clientCache (SWR tab cache)", () => {
  beforeEach(() => {
    clearCache();
  });

  it("lưu và đọc lại dữ liệu cùng mốc updatedAt", () => {
    setCached("tab:today", { done: 2, total: 3 }, 1000);
    expect(getCached<{ done: number; total: number }>("tab:today")).toEqual({
      data: { done: 2, total: 3 },
      updatedAt: 1000,
    });
  });

  it("kiểm tra độ tươi theo maxAgeMs", () => {
    setCached("tab:history", [1, 2, 3], 10_000);
    expect(isFresh("tab:history", 30_000, 25_000)).toBe(true);
    expect(isFresh("tab:history", 30_000, 40_000)).toBe(false);
    expect(isFresh("tab:missing", 30_000, 25_000)).toBe(false);
  });

  it("markStale giữ lại dữ liệu để không chớp trắng nhưng đánh dấu hết tươi", () => {
    setCached("tab:today", "cached-view", 50_000);
    markStale("tab:today");
    expect(getCached<string>("tab:today")?.data).toBe("cached-view");
    expect(isFresh("tab:today", 30_000, 50_001)).toBe(false);
  });

  it("invalidateCache và invalidatePrefix xóa đúng khóa", () => {
    setCached("today:ma", 1, 100);
    setCached("today:bn", 2, 100);
    setCached("history:ma", 3, 100);

    invalidatePrefix("today:");
    expect(getCached("today:ma")).toBeUndefined();
    expect(getCached("today:bn")).toBeUndefined();
    expect(getCached("history:ma")?.data).toBe(3);

    invalidateCache("history:ma");
    expect(getCached("history:ma")).toBeUndefined();
  });

  it("thông báo tới subscriber khi dữ liệu thay đổi", () => {
    const fn = vi.fn();
    const unsub = subscribeCache(fn);
    setCached("k", 1, 1);
    markStale("k");
    clearCache();
    expect(fn).toHaveBeenCalledTimes(3);
    unsub();
    setCached("k2", 2, 2);
    expect(fn).toHaveBeenCalledTimes(3);
  });
});
