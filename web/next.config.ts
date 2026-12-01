import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker imajı için yalnızca gerekli dosyaları içeren bağımsız sunucu çıktısı.
  output: "standalone",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
