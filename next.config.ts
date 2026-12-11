import type { NextConfig } from "next";

/**
 * The KimPix backend uses a session cookie (SESSION) and a CSRF cookie (XSRF-TOKEN),
 * so the browser must see the API on the same origin as the frontend.
 * Every /api/* request is proxied to the backend set in KIMPIX_API_URL.
 */
const apiUrl = process.env.KIMPIX_API_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  reactCompiler: true,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
