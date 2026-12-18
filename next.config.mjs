/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // ESLint chưa cấu hình ở Pha 0; không để lint chặn build.
  eslint: { ignoreDuringBuilds: true },
  // Đảm bảo Vercel serverless bundle kèm font tiếng Việt & logo thật cho API xuất PDF (M4).
  outputFileTracingIncludes: {
    "/api/report/pdf": ["./lib/fonts/**/*", "./public/icons/icon-192.png"],
  },
  experimental: {
    // Bộ đệm phía điện thoại (Router Cache): giữ dữ liệu trang động đã ghé/đã prefetch
    // trong 30s -> bấm Sửa/Thêm (đã prefetch) mở gần như tức thì, quay lại trang cũ không tải lại.
    // Sau khi lưu/xóa, server action gọi revalidatePath() để xóa đệm ngay, tránh hiện bản cũ.
    staleTimes: { dynamic: 45, static: 180 },
  },
};

export default nextConfig;
