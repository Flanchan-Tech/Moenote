import type { NextConfig } from "next";

const standalone = process.env.NEXT_STANDALONE === "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  ...(standalone
    ? {
        output: "export" as const,
        trailingSlash: true,
        images: { unoptimized: true },
        env: { NEXT_PUBLIC_STANDALONE: "true" },
      }
    : {}),
};

export default nextConfig;
