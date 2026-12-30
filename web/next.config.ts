import type { NextConfig } from "next";
import { withRedact } from "./with-redact";

const isProd = process.env.NODE_ENV === "production";

/**
 * Browser CSP is set in proxy.ts (cacheComponents-compatible).
 * Static headers cover the rest of the hardening surface.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value:
      "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), interest-cohort=()",
  },
  {
    key: "Reporting-Endpoints",
    value: 'csp-endpoint("/api/csp-report")',
  },
  ...(isProd
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  // Docker image uses the traced standalone server; host `next start` stays unchanged.
  output: process.env.SPST_DOCKER_WEB === "1" ? "standalone" : undefined,
  cacheComponents: true,
  cacheLife: {
    catalog: {
      stale: 30,
      revalidate: 15,
      expire: 300,
    },
  },
  partialPrefetching: true,
  poweredByHeader: false,
  logging: {
    browserToTerminal: "error",
  },  
  productionBrowserSourceMaps: false,
  compress: true,
  compiler: {
    styledComponents: true,
  },
  // Keep jsdom (isomorphic-dompurify) out of the Node server graph when unused.
  serverExternalPackages: ["jsdom", "isomorphic-dompurify"],
  experimental: {
    // DevTools request timelines (compilation / fetch / render). Off in production builds.
    requestInsights: process.env.NODE_ENV === "development",
    sri: {
      algorithm: "sha256",
    },
    // Loose/heuristic CSS chunking works with Turbopack; "strict" is webpack-only.
    cssChunking: true,
    turbopackMinifyBeforeChunking: true,
    turbopackSharedRuntime: true,
    turbopackClientSideNestedAsyncChunking: true,
    turbopackChunking: {
      // Prefer fewer requests on the homepage + catalog entry routes.
      priorityRoutes: [/^\/$/, /^\/books$/, /^\/authors$/, /^\/categories$/],
      priorityBoost: 1.6,
      firstPageLoadPriority: 0.55,
      // Keep small helpers merged; split large admin / 3D / editor islands.
      minChunkSize: 20_000,
      maxMergeChunkSize: 80_000,
      maxChunkSize: 350_000,
      maxChunkCountPerGroup: 36,
      clusters: [
        [/^\/$/, /^\/books/, /^\/authors/, /^\/categories/, /^\/library/],
        [/^\/admin/, /^\/login/],
        [/^\/bookings/],
      ],
    },
    optimizePackageImports: [
      "framer-motion",
      "@react-three/drei",
      "@react-three/fiber",
      "@tanstack/react-pacer",
      "@tanstack/react-virtual",
      "@tanstack/charts",
      "@tanstack/react-query",
      "react-admin",
      "ra-core",
      "ra-ui-materialui",
      "@mui/material",
      "@mui/icons-material",
      "@mui/system",
      "styled-components",
      "@base-ui/react",
      "@tiptap/react",
      "@tiptap/core",
      "@tiptap/starter-kit",
      "cmdk",
      "zod",
      "@casl/ability",
      "@casl/react",
      "driver.js",
      "three",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      {
        source: "/nahlasit-chybu",
        destination: "/report-issue",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/books/:id.md",
        destination: "/retired-md/books/:id",
      },
      {
        source: "/authors/:id.md",
        destination: "/retired-md/authors/:id",
      },
      {
        source: "/categories/:id.md",
        destination: "/retired-md/categories/:id",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          ...securityHeaders,
          { key: "TDM-Reservation", value: "1" },
          { key: "X-Robots-Tag", value: "noai, noimageai" },
          {
            key: "Content-Signal",
            value: "search=yes, ai-train=no, ai-input=no",
          },
        ],
      },
    ];
  },
};

export default withRedact(nextConfig);
