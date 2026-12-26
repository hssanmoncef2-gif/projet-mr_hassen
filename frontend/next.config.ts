import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const apiOrigin = process.env.API_ORIGIN?.replace(/\/$/, "");
const nextConfig: NextConfig = {
  // Keep the refresh cookie first-party when the API lives on a separate host.
  env: {
    NEXT_PUBLIC_API_URL: apiOrigin
      ? ""
      : (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"),
  },
  async rewrites() {
    return apiOrigin
      ? [{ source: "/api/:path*", destination: apiOrigin + "/api/:path*" }]
      : [];
  },
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
