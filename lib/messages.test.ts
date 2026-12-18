import { describe, expect, it } from "vitest";
import { adminCriticalPush, adminCriticalTelegram } from "./messages";

describe("adminCriticalPush / adminCriticalTelegram (M3)", () => {
  it("định dạng giờ 24h theo UTC+7, số #.### và escape HTML", () => {
    const group = {
      personName: "Minh <Anh>",
      scheduledAtISO: "2026-12-18T01:00:00.000Z", // 08:00 giờ VN
      overdueMinutes: 18,
      medNames: ["Levetiracetam 500mg", "Amlodipine & B"],
    };

    const push = adminCriticalPush(group);
    expect(push.title).toBe("Thuốc quan trọng chưa uống · Minh <Anh>");
    expect(push.body).toContain("08:00");
    expect(push.body).toContain("2 thuốc quan trọng");
    expect(push.body).toContain("18 phút");
    expect(push.url).toBe("/");

    const tg = adminCriticalTelegram(group);
    expect(tg).toContain("Minh &lt;Anh&gt;");
    expect(tg).toContain("Amlodipine &amp; B (quan trọng)");
    expect(tg).toContain("08:00");
  });
});
