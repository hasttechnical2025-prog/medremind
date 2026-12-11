// Sinh biểu tượng PWA (chủ đề y học: vòng tròn màu nhấn + chữ thập đỏ trên nền trắng) ra PNG.
// Chạy: npm run gen:icons  (đọc màu từ NEXT_PUBLIC_ACCENT_COLOR, mặc định #0F766E).
// Tạo lại khi đổi màu nhấn của một bản triển khai.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const accent = (process.env.NEXT_PUBLIC_ACCENT_COLOR || "#0F766E").trim();
// Màu chữ thập (đỏ y tế): cố định theo thiết kế logo. Chỉ vòng tròn đổi theo màu nhấn (env).
const cross = "#E23A3A";
const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");

// Nội dung icon: vòng tròn (nét hở, bo tròn hai đầu như nét cọ) màu nhấn + chữ thập đỏ
// căn giữa chính xác. Canvas 512, tâm (256,256). Dùng trên nền trắng.
function content(color) {
  return `
    <circle cx="256" cy="256" r="168" fill="none" stroke="${color}" stroke-width="34"
            stroke-linecap="round" stroke-dasharray="905 151"
            transform="rotate(128 256 256)"/>
    <rect x="212" y="156" width="88" height="200" rx="22" fill="${cross}"/>
    <rect x="156" y="212" width="200" height="88" rx="22" fill="${cross}"/>`;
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
