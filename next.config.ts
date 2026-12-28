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

  const dev = phase === PHASE_DEVELOPMENT_SERVER;
  // Content-Security-Policy. A nonce with 'strict-dynamic' is the stricter option, but Next's
  // Turbopack build injects its bootstrap <script> tags without the nonce, which breaks the app,
  // so scripts are limited to our own origin instead. The page has no HTML-injection sink (React
  // escapes everything, there is no dangerouslySetInnerHTML, and the Markdown is built as nodes),
  // so the practical XSS surface is small; this still blocks foreign scripts, framing, plugins,
  // <base> hijacking and off-site form posts. In dev, the hot reloader needs eval and a WebSocket.
  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    // Tailwind's stylesheet is same-origin; motion and a few components set inline style attributes.
    `style-src 'self' 'unsafe-inline'`,
    // The Pix QR code is a data: URI; audio previews and recordings are blob:.
    `img-src 'self' data: blob:`,
    `font-src 'self'`,
    // The API and the live streams (SSE) are same-origin through the rewrite; ws: is the dev reloader.
    `connect-src 'self'${dev ? " ws:" : ""}`,
    // The alert overlay embeds YouTube through the no-cookie host; the dashboard previews its own overlay.
    `frame-src 'self' https://www.youtube-nocookie.com`,
    `media-src 'self' blob:`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    // Only our own dashboard embeds our pages (the overlay preview); nobody else may frame us.
    `frame-ancestors 'self'`,
    ...(dev ? [] : [`upgrade-insecure-requests`]),
  ].join("; ");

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
    // Security headers for every response.
    async headers() {
      return [
        {
          source: "/:path*",
          headers: [
            { key: "Content-Security-Policy", value: csp },
            // Force HTTPS for two years, including subdomains, and allow preloading.
            { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
            // Never let the browser guess a response's type (blocks some injection tricks).
            { key: "X-Content-Type-Options", value: "nosniff" },
            // Only our own pages may frame our pages (the dashboard previews its own overlay).
            { key: "X-Frame-Options", value: "SAMEORIGIN" },
            // Send only the origin, and nothing, to other sites; the overlay page already sends nothing.
            { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            // Turn off device features we do not use; the microphone stays on for the donor's audio.
            { key: "Permissions-Policy", value: "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)" },
            // A page we open in a new tab cannot reach back into ours.
            { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          ],
        },
      ];
    },
  };
}
