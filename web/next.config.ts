import type { NextConfig } from "next";
import { withRedact } from "@tanstack/redact/next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Browser CSP (nonce, no script unsafe-inline) is set per-request in middleware.ts.
 * Static headers here cover the rest of the hardening surface.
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
  // Nonce CSP requires per-request HTML (Next attaches nonce to scripts from
  // the request CSP header). PPR / cacheComponents cannot ship a static shell
  // with a fresh nonce — security wins for this school app.
  cacheComponents: false,
  poweredByHeader: false,
  compress: true,
  compiler: {
    styledComponents: true,
  },
  experimental: {
    // Subresource Integrity on bundled scripts (belt + suspenders with nonce CSP).
    sri: {
      algorithm: "sha256",
    },
    optimizePackageImports: [
      "framer-motion",
      "@react-three/drei",

      "@react-three/fiber",
      "@tanstack/react-pacer",
      "@tanstack/react-virtual",
      "@tanstack/charts",
      "react-admin",
      "@mui/material",
      "@mui/icons-material",
      "styled-components",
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
  async rewrites() {
    return [
      {
        source: "/books/:id.md",
        destination: "/_md/books/:id",
      },
      {
        source: "/authors/:id.md",
        destination: "/_md/authors/:id",
      },
      {
        source: "/categories/:id.md",
        destination: "/_md/categories/:id",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          ...securityHeaders,
          {
            key: "Link",
            value: '</llms.txt>; rel="describedby"',
          },
        ],
      },
      {
        source: "/",
        headers: [
          {
            key: "Link",
            value:
              '</overview.md>; rel="alternate"; type="text/markdown", </llms.txt>; rel="describedby"',
          },
        ],
      },
    ];
  },
};

export default withRedact(nextConfig);
