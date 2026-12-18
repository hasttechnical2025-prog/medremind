import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { brand, hasCustomAccent } from "@/lib/env";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: brand.appName,
  description: "Nhắc uống thuốc và ghi lại giờ uống. App chỉ nhắc và ghi lại.",
  applicationName: brand.appName,
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: brand.shortName,
  },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  // Tiệp thanh trạng thái với màu nền --bg ở cả sáng lẫn tối (chuẩn PWA native).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F7F4" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1613" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/*
 * Khi bản triển khai dùng màu nhấn khác mặc định, tiêm biến --acc (và --accbg suy ra)
 * cho cả sáng lẫn tối. Màu mặc định để nguyên tokens.css để giữ biến --acc riêng cho dark mode.
 */
const brandStyle = hasCustomAccent
  ? `:root{--acc:${brand.accent};--accbg:color-mix(in srgb, ${brand.accent} 16%, var(--card));--onacc:#fff}`
  : null;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" className={inter.variable}>
      <head>
        {brandStyle ? <style id="brand-accent">{brandStyle}</style> : null}
      </head>
      <body>
        {children}
        {/* Cổng chặn PC: app chỉ dùng trên điện thoại. Hiện cảnh báo trên máy có chuột
            (hover + pointer chính xác); điện thoại cảm ứng thì ẩn. Thuần CSS, không JS. */}
        <div className="pcBlock" role="alert">
          <div className="pcBlockCard">
            <svg
              width="56"
              height="56"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="7" y="2" width="10" height="20" rx="2.5" />
              <line x1="11" y1="18" x2="13" y2="18" />
            </svg>
            <h1>Ứng dụng chỉ hoạt động trên điện thoại</h1>
            <p>Vui lòng mở {brand.appName} trên điện thoại và thêm vào màn hình chính.</p>
          </div>
        </div>
      </body>
    </html>
  );
}
