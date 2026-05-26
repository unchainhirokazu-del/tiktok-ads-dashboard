/** @type {import('next').NextConfig} */

const isProd = process.env.NODE_ENV === 'production';

// CSP は Next.js (hydration の inline script) + Tailwind (inline style) + Recharts (SVG / 動画系)
// を動かすため最小限の 'unsafe-inline' / 'unsafe-eval' を許容。connect-src は self のみ
// (外部 API は server-side で /api/ads/* 経由)。dev では HMR の ws を許可。
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  `connect-src 'self'${isProd ? '' : ' ws: wss:'}`,
  "font-src 'self' data:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const securityHeaders = [
  // HTTPS 強制 (Vercel 全配信は HTTPS のため安全)
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  // clickjacking 対策
  { key: 'X-Frame-Options', value: 'DENY' },
  // MIME sniffing 抑止
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Referrer 情報を最小化
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // 不要 API を無効化
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
  // XSS / data exfil 防御
  { key: 'Content-Security-Policy', value: csp },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false, // X-Powered-By: Next.js を出さない (バージョン推測攻撃軽減)

  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
