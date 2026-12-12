// Xác thực request cron: so sánh Authorization: Bearer <CRON_SECRET> theo thời gian hằng định.
// Vercel Cron tự thêm header này khi env CRON_SECRET được đặt (docs/03).
import { timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

/** true nếu header Authorization khớp CRON_SECRET. */
export function isAuthorizedCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  return safeEqual(header, `Bearer ${secret}`);
}
