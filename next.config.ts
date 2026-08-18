import type { NextConfig } from "next";

// Baseline security headers (spec §34). These are safe with the app's rendering (they restrict
// framing, sniffing, referrer and cross-origin embedding without touching script/style sources,
// which would require nonces to avoid breaking Next/Recharts).
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    // Clickjacking + base/form/object hardening. Kept intentionally narrow to avoid breaking
    // hydration; tighten script-src/style-src with a nonce in a dedicated pass.
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  eslint: {
    // Lint is run separately; don't block production builds on lint.
    ignoreDuringBuilds: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          ...securityHeaders,
          // HSTS only meaningfully applies over HTTPS in production.
          ...(process.env.NODE_ENV === "production"
            ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
            : []),
        ],
      },
    ];
  },
};

export default nextConfig;
