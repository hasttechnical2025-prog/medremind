/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // ESLint chưa cấu hình ở Pha 0; không để lint chặn build.
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
