// Phiên bản app đọc từ file VERSION ở gốc repo (hiển thị ở tab Tài khoản của admin).
import { readFile } from "node:fs/promises";
import path from "node:path";

export async function appVersion(): Promise<string> {
  try {
    const raw = await readFile(path.join(process.cwd(), "VERSION"), "utf8");
    return raw.trim() || "—";
  } catch {
    return "—";
  }
}
