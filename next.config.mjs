/** @type {import('next').NextConfig} */

// SEC-09: Content-Security-Policy - the browser runs scripts only from our domain
// and telegram.org; a foreign script (a swapped link, an injected tag) will not load. What is allowed and why:
//   script-src  'self' + telegram.org (telegram-web-app.js); 'unsafe-inline' - Next.js inlines its
//               hydration scripts and our theme script (with a nonce the pages would stop being static);
//               cdn.jsdelivr.net - only with NEXT_PUBLIC_DEBUG=1 (eruda, with integrity).
//   connect-src 'self' + https: and wss: - the backend API (each environment has its own URL) and TON Connect bridges:
//               their URLs come from the wallet list (config.ton.org) and change without us. Scripts are still only ours.
//   img-src     https: and data: - Telegram avatars and wallet icons in the TON Connect modal.
//   style-src   'unsafe-inline' - the TON Connect modal and next/font inject styles into the page.
//   frame-ancestors - the Mini App opens in an iframe only in Telegram Web (web.telegram.org), nowhere else
//               (clickjacking protection: a foreign site cannot frame the app).
// If something stops working in Telegram: set CSP_REPORT_ONLY=1 in the Vercel variables and Redeploy - the browser will
// only log violations to the console without blocking (find what to add, then set it back to 0).
const DEBUG = process.env.NEXT_PUBLIC_DEBUG === '1';
const REPORT_ONLY = process.env.CSP_REPORT_ONLY === '1';
// Local development (next dev): the backend on http://localhost - dev only, not in the Vercel build
const LOCAL = process.env.NODE_ENV !== 'production' ? ' http://localhost:* ws://localhost:*' : '';

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://telegram.org${DEBUG ? ' https://cdn.jsdelivr.net' : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https: wss:${LOCAL}`,
  "frame-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org",
].join('; ');

const securityHeaders = [
  { key: REPORT_ONLY ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    serverActions:{
      allowedOrigins: ["*.serveousercontent.com"]
    }
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
