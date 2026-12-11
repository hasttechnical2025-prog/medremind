// Sinh biểu tượng PWA (chủ đề y học: vòng tròn màu nhấn + chữ thập đỏ trên nền trắng) ra PNG.
// Chạy: npm run gen:icons  (đọc màu từ NEXT_PUBLIC_ACCENT_COLOR, mặc định #0F766E).
// Tạo lại khi đổi màu nhấn của một bản triển khai.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const accent = (process.env.NEXT_PUBLIC_ACCENT_COLOR || "#0F766E").trim();
// Màu chữ thập (đỏ y tế): cố định theo thiết kế logo. Chỉ vòng đổi theo màu nhấn (env).
const cross = "#E23A3A";
const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");

// ----- Hai mảnh lưỡi liềm tạo thành vòng elip nhẹ, hai khe trên trục 10h–4h -----
// Toạ độ theo mặt đồng hồ: 12h ở trên, 3h bên phải. Tâm (256,256).
const CX = 256,
  CY = 256;
const EX = 1.0, // bán trục ngang
  EY = 0.9; // bán trục dọc (nhỏ hơn -> elip hơi dẹt theo chiều dọc)
const RC = 168, // bán kính đường tâm của vòng
  RO = 188, // mép ngoài (chỗ phình giữa lưỡi liềm)
  RI = 148; // mép trong (chỗ phình giữa lưỡi liềm)

function P(hour, r) {
  const a = (hour / 12) * Math.PI * 2;
  return [CX + r * EX * Math.sin(a), CY - r * EY * Math.cos(a)];
}
// Một lưỡi liềm: nhọn ở hai đầu (h0, h1), phình dần ra/vào ở giữa (hàm sin).
function crescent(h0, h1) {
  const N = 48;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    pts.push(P(h0 + (h1 - h0) * u, RC + (RO - RC) * Math.sin(Math.PI * u)));
  }
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    pts.push(P(h1 + (h0 - h1) * u, RC - (RC - RI) * Math.sin(Math.PI * u)));
  }
  return "M " + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ") + " Z";
}
// Khe 10h: từ 10.5h -> 3.5h (nửa trên-phải) và 4.5h -> 9.5h (nửa dưới-trái).
const ARC_A = crescent(10.5, 15.5);
const ARC_B = crescent(4.5, 9.5);

// Nội dung icon: 2 lưỡi liềm màu nhấn + chữ thập đỏ căn giữa. Canvas 512. Dùng trên nền trắng.
function content(color) {
  return `
    <path d="${ARC_A}" fill="${color}"/>
    <path d="${ARC_B}" fill="${color}"/>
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
