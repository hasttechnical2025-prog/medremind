// Sinh biểu tượng PWA (chủ đề y học: chữ thập trắng trên nền màu nhấn) ra PNG.
// Chạy: npm run gen:icons  (đọc màu từ NEXT_PUBLIC_ACCENT_COLOR, mặc định #0F766E).
// Tạo lại khi đổi màu nhấn của một bản triển khai.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const accent = (process.env.NEXT_PUBLIC_ACCENT_COLOR || "#0F766E").trim();
const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");

// Chữ thập y học: hai thanh bo tròn, canh giữa.
function cross(len) {
  const t = 104; // độ dày thanh
  const c = 256; // tâm (canvas 512)
  const half = len / 2;
  const rx = t / 2;
  return `
    <rect x="${c - t / 2}" y="${c - half}" width="${t}" height="${len}" rx="${rx}" fill="#ffffff"/>
    <rect x="${c - half}" y="${c - t / 2}" width="${len}" height="${t}" rx="${rx}" fill="#ffffff"/>`;
}

// "any": nền bo góc, trong suốt ngoài góc, chữ thập lớn.
const svgAny = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect x="0" y="0" width="512" height="512" rx="114" fill="${accent}"/>
  ${cross(300)}
</svg>`;

// "maskable"/apple: nền tràn viền (không trong suốt), chữ thập nhỏ hơn để nằm trong vùng an toàn.
const svgFull = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect x="0" y="0" width="512" height="512" fill="${accent}"/>
  ${cross(248)}
</svg>`;

async function png(svg, size, file) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(join(outDir, file));
  console.log("  đã tạo", file);
}

await mkdir(outDir, { recursive: true });
console.log("Màu nhấn:", accent);
await png(svgAny, 192, "icon-192.png");
await png(svgAny, 512, "icon-512.png");
await png(svgFull, 512, "icon-maskable-512.png");
await png(svgFull, 180, "apple-touch-icon.png");
console.log("Xong.");
