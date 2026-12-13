import { describe, it, expect } from "vitest";
import { rememberFromValue, applyRemember, REMEMBER_COOKIE } from "./remember";

describe("rememberFromValue", () => {
  it("mặc định giữ đăng nhập khi chưa có cookie", () => {
    expect(rememberFromValue(undefined)).toBe(true);
  });
  it("'1' là giữ", () => expect(rememberFromValue("1")).toBe(true));
  it("'0' là không giữ", () => expect(rememberFromValue("0")).toBe(false));
  it("tên cookie", () => expect(REMEMBER_COOKIE).toBe("mr-remember"));
});

describe("applyRemember", () => {
  it("giữ đăng nhập: giữ nguyên options", () => {
    const o = { maxAge: 123, path: "/", sameSite: "lax" as const };
    expect(applyRemember(o, true)).toEqual(o);
  });
  it("không giữ: bỏ maxAge và expires -> cookie phiên", () => {
    const o = {
      maxAge: 123,
      expires: new Date(Date.now() + 60_000),
      path: "/",
      sameSite: "lax" as const,
    };
    const r = applyRemember(o, false);
    expect(r.maxAge).toBeUndefined();
    expect(r.expires).toBeUndefined();
    expect(r.path).toBe("/");
    expect(r.sameSite).toBe("lax");
  });
  it("không giữ: không làm hỏng options gốc", () => {
    const o = { maxAge: 123, path: "/" };
    applyRemember(o, false);
    expect(o.maxAge).toBe(123);
  });
  it("không giữ nhưng là lệnh xóa (maxAge<=0): giữ nguyên để đăng xuất sạch", () => {
    const o = { maxAge: 0, path: "/" };
    expect(applyRemember(o, false)).toEqual(o);
    const o2 = { maxAge: -1, path: "/" };
    expect(applyRemember(o2, false)).toEqual(o2);
  });
  it("không giữ nhưng expires đã qua: giữ nguyên", () => {
    const o = { expires: new Date(Date.now() - 1000), path: "/" };
    expect(applyRemember(o, false)).toEqual(o);
  });
});
