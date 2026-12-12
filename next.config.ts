import type { NextConfig } from "next";
import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const nextConfig: NextConfig = {
  // Playwright's dev webServer uses http://127.0.0.1:3000; Next dev blocks its
  // HMR/dev resources from non-canonical origins unless listed here. Dev only.
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    agentFeedback: true,
    optimizePackageImports: ["lucide-react", "date-fns", "@tanstack/react-query", "sonner"],
  },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/home", destination: "/", permanent: true },
      { source: "/sign-up", destination: "/sign-in", permanent: true },
      // Common typed spellings of the brand. Consolidate instead of 404ing;
      // the /brand page explains the name for anyone who keeps looking.
      { source: "/icon", destination: "/", permanent: true },
      { source: "/ikon", destination: "/", permanent: true },
      { source: "/icone-app", destination: "/", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self), payment=()",
          },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Content-Security-Policy",
            value: `default-src 'self'; script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://telegram.org https://va.vercel-scripts.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https: wss:${process.env.NODE_ENV === "development" ? " http: ws:" : ""}; frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none';`,
          },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withBundleAnalyzer(nextConfig);
