import type { NextConfig } from "next";

const portalBase = process.env.PORTAL_BASE?.replace(/\/$/, "") ?? "";
const exporting = portalBase.length > 0;

const nextConfig: NextConfig = {
  devIndicators: false,
  cacheComponents: !exporting,
  partialPrefetching: !exporting,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  ...(exporting
    ? {
        output: "export",
        basePath: portalBase,
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
};

export default nextConfig;
