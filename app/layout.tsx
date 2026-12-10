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
  themeColor: brand.accent,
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
      <body>{children}</body>
    </html>
  );
}
