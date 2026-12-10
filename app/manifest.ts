import type { MetadataRoute } from "next";
import { brand } from "@/lib/env";

// Manifest PWA sinh động từ env (docs/06): không để file tĩnh, không viết cứng tên/màu nhà nào.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: brand.appName,
    short_name: brand.shortName,
    description: "Nhắc uống thuốc và ghi lại giờ uống.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F6F7F4",
    theme_color: brand.accent,
    lang: "vi",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
