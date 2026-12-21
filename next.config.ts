import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants";

/**
 * The KimPix backend uses a session cookie (SESSION) and a CSRF cookie (XSRF-TOKEN),
 * so the browser must see the API on the same origin as the frontend.
 * The routes below are proxied to the backend set in KIMPIX_API_URL:
 *   /api/*            REST API
 *   /oauth2/*         start of the Google login (Spring Security)
 *   /login/oauth2/*   Google login callback (Spring Security)
 *
 * The rewrites are fixed at build time: after changing KIMPIX_API_URL, rebuild.
 */
export default function config(phase: string): NextConfig {
  const raw = process.env.KIMPIX_API_URL;

  // Without the backend URL the app would silently point at nothing: stop dev and build.
  if (!raw && (phase === PHASE_PRODUCTION_BUILD || phase === PHASE_DEVELOPMENT_SERVER)) {
    throw new Error(
      "KIMPIX_API_URL is not set. Set it to the backend's URL (e.g. https://kimpix.onrender.com) in .env.local or the environment.",
    );
  }

  // `next start` serves the rewrites fixed by the build, so the value here is not used then.
  const apiUrl = (raw ?? "").replace(/\/+$/, "").replace(/\/api$/, "");

  return {
    reactCompiler: true,
    poweredByHeader: false,
    // Next's gzip buffers proxied event streams (SSE), so the overlay would never receive an alert.
    // Compressing pages is left to the hosting's edge (Render).
    compress: false,
    async rewrites() {
      return [
        { source: "/api/:path*", destination: `${apiUrl}/api/:path*` },
        { source: "/oauth2/:path*", destination: `${apiUrl}/oauth2/:path*` },
        { source: "/login/oauth2/:path*", destination: `${apiUrl}/login/oauth2/:path*` },
      ];
    },
  };
}
