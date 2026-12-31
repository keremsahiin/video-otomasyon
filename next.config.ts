import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  // Tarayıcılar bu adresi kendiliğinden ister.
  rewrites: async () => [{ source: "/favicon.ico", destination: "/icon.svg" }],
  distDir: process.env.OTOMASYON_DIST ?? ".next",
  // Uzun istekler için; Claude'un okuyabileceğinden büyüktür.
  experimental: { serverActions: { bodySizeLimit: "20mb" } },
  serverExternalPackages: ["@anthropic-ai/claude-agent-sdk", "@remotion/renderer", "@remotion/bundler"],
};
export default config;
