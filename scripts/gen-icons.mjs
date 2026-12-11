// Sinh biểu tượng PWA (chủ đề y học: lá + chữ thập màu nhấn trên nền trắng) ra PNG.
// Chạy: npm run gen:icons  (đọc màu từ NEXT_PUBLIC_ACCENT_COLOR, mặc định #0F766E).
// Tạo lại khi đổi màu nhấn của một bản triển khai.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const accent = (process.env.NEXT_PUBLIC_ACCENT_COLOR || "#0F766E").trim();
const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");

// Nội dung icon: lá + chữ thập y học màu nhấn (phẳng), canvas 512. Dùng trên nền trắng.
function content(color) {
  return `
    <g transform="translate(62,196) scale(2.15) rotate(-8)">
      <path d="M50 92 C22 78 14 44 30 14 C58 26 86 56 70 86 C64 90 57 92 50 92 Z" fill="${color}"/>
      <path d="M41 82 C48 60 56 44 62 32" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
    </g>
    <rect x="282" y="146" width="78" height="232" rx="39" fill="${color}"/>
    <rect x="205" y="223" width="232" height="78" rx="39" fill="${color}"/>`;
}

// "any": nền trắng bo góc + viền nhạt, lá + thập màu nhấn.
const svgAny = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect x="2" y="2" width="508" height="508" rx="114" fill="#ffffff" stroke="#e5e7eb" stroke-width="4"/>
  ${content(accent)}
</svg>`;

// "maskable"/apple: nền trắng tràn viền (không trong suốt), nội dung thu nhỏ nằm trong vùng an toàn.
const svgFull = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect x="0" y="0" width="512" height="512" fill="#ffffff"/>
  <g transform="translate(256,256) scale(0.84) translate(-256,-256)">
    ${content(accent)}
  </g>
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
