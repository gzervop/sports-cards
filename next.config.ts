import type { NextConfig } from "next";

/**
 * The catalog is read-only, so every page is generated at build time from Postgres.
 * STATIC_EXPORT=1 writes a plain static site to out/ (used for GitHub Pages);
 * NEXT_PUBLIC_BASE_PATH sets the sub-path it is served from, e.g. /sports-cards.
 */
const isExport = process.env.STATIC_EXPORT === "1";
/**
 * Server-only files (API routes, auth callback, the session proxy) are named *.live.ts so the
 * static export never sees them: they need a server, which GitHub Pages doesn't have.
 */
const pageExtensions = isExport ? ["tsx", "ts"] : ["tsx", "ts", "live.ts"];

const nextConfig: NextConfig = {
  ...(isExport && { output: "export", trailingSlash: true, images: { unoptimized: true } }),
  pageExtensions,
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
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
