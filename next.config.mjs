import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const emptyPolyfill = path.join(__dirname, "lib/empty-polyfill.js");

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Capas manuais às vezes vêm de encrypted-tbn*.gstatic.com
    remotePatterns: [
      { protocol: "https", hostname: "cdn-images.dzcdn.net" },
      { protocol: "https", hostname: "e-cdns-images.dzcdn.net" },
      { protocol: "https", hostname: "**.mzstatic.com" },
      { protocol: "https", hostname: "**.gstatic.com" },
    ],
    formats: ["image/avif", "image/webp"],
  },
  // Tailwind cabe no HTML (~9 KB) — elimina request render-blocking do CSS (PageSpeed).
  experimental: {
    inlineCss: true,
  },
  async headers() {
    const privado = [
      { key: "Cache-Control", value: "private, no-store" },
    ];
    return [
      { source: "/voce-vs-podcast", headers: privado },
      { source: "/perfil", headers: privado },
      { source: "/seguranca", headers: privado },
      { source: "/api/reco", headers: privado },
      { source: "/api/reco/:path*", headers: privado },
      { source: "/api/me", headers: privado },
      { source: "/api/me/:path*", headers: privado },
      { source: "/api/onboarding/:path*", headers: privado },
    ];
  },
  // PageSpeed "Legacy JavaScript": Next sempre importa polyfill-module
  // (at/flat/hasOwn/…) mesmo com browserslist moderno. Stub noito.
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      [require.resolve("next/dist/build/polyfills/polyfill-module")]:
        emptyPolyfill,
    };
    return config;
  },
};

export default nextConfig;
