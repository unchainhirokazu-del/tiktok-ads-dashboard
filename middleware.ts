/**
 * middleware.ts
 *
 * 方針:
 *   - /dashboard は **公開** (Vercel URL を知っていれば誰でもアクセス可)
 *   - /api/ads/*  は **保護**:
 *       - 同一オリジン (ブラウザの /dashboard 内 fetch) からのみ素通し
 *       - それ以外 (curl / 外部 fetch / 別サイト) は IP allowlist + Basic Auth / Bearer Token
 *
 * 同一オリジン判定:
 *   - `Sec-Fetch-Site: same-origin` ヘッダで判定
 *     (主要ブラウザは fetch/XHR 時に自動付与、curl は付与しない)
 *   - これにより:
 *       * ダッシュボード画面の internal fetch → bypass ✅
 *       * curl 直叩き                          → 認証要求 ✅
 *       * 別サイトからの cross-origin fetch     → 認証要求 ✅
 *   - 注: ヘッダ偽装は技術的に可能だが、"casual probing 防御" としては十分。
 *     より強い隔離が必要なら HTTP-only Cookie のセッション層を別途追加すること。
 *
 * 防御階層 (/api/ads/* に対してのみ評価):
 *   0) Sec-Fetch-Site === 'same-origin'         → next() (bypass)
 *   1) IP allowlist  (DASHBOARD_ALLOWED_IPS)    → 不一致なら 403
 *   2) 認証情報設定の有無                       → 未設定で prod=503 / dev=通過
 *   3) Basic Auth / Bearer Token                → 不一致なら 401 + WWW-Authenticate
 *
 * 注意:
 *   - 比較は定数時間 (timing attack 緩和)
 *   - 内部情報・env 変数名はレスポンスに出さない
 *   - secret はログ出力しない
 *   - Edge Runtime 対応 (atob のみ使用)
 */

import { NextRequest, NextResponse } from 'next/server';

const REALM = 'JOB PORT Ads API';

export function middleware(req: NextRequest): NextResponse {
  const isProd = process.env.NODE_ENV === 'production';

  // ───────────── 0) 同一オリジン bypass ─────────────
  // ブラウザの fetch/XHR は Sec-Fetch-Site: same-origin を自動付与する
  // /dashboard 画面からの内部 fetch はここで通る
  if (req.headers.get('sec-fetch-site') === 'same-origin') {
    return NextResponse.next();
  }

  // ───────────── 1) IP allowlist (任意, 本番のみ) ─────────────
  const allowedIpsRaw = process.env.DASHBOARD_ALLOWED_IPS;
  if (isProd && allowedIpsRaw && allowedIpsRaw.trim() !== '') {
    const allowedIps = parseIpList(allowedIpsRaw);
    if (allowedIps.length > 0) {
      const clientIp = resolveClientIp(req);
      if (!clientIp || !allowedIps.includes(clientIp)) {
        return new NextResponse('Forbidden', {
          status: 403,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        });
      }
    }
  }

  // ───────────── 2) 認証情報設定チェック ─────────────
  const user    = process.env.DASHBOARD_AUTH_USER;
  const pass    = process.env.DASHBOARD_AUTH_PASSWORD;
  const bearer  = process.env.DASHBOARD_BEARER_TOKEN;
  const hasBasic  = Boolean(user && pass);
  const hasBearer = Boolean(bearer);

  if (!hasBasic && !hasBearer) {
    if (isProd) {
      return new NextResponse('Service unavailable', {
        status: 503,
        headers: { 'Cache-Control': 'no-store' },
      });
    }
    return NextResponse.next();
  }

  // ───────────── 3) 認証検証 ─────────────
  const authHeader = req.headers.get('authorization') ?? '';

  // Bearer
  if (hasBearer && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (constantTimeEqual(token, bearer as string)) {
      return NextResponse.next();
    }
  }

  // Basic
  if (hasBasic && authHeader.startsWith('Basic ')) {
    const b64 = authHeader.slice(6).trim();
    let decoded = '';
    try {
      decoded = atob(b64);
    } catch {
      // invalid base64 -> fall through to 401
    }
    const colonIdx = decoded.indexOf(':');
    if (colonIdx >= 0) {
      const u = decoded.slice(0, colonIdx);
      const p = decoded.slice(colonIdx + 1);
      if (u === user && constantTimeEqual(p, pass as string)) {
        return NextResponse.next();
      }
    }
  }

  // 401 (内部情報は一切出さない)
  return new NextResponse('Authentication required', {
    status: 401,
    headers: {
      'WWW-Authenticate': `Basic realm="${REALM}", charset="UTF-8"`,
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

/**
 * 保護対象: /api/ads/* のみ
 * /dashboard は公開 (matcher 対象外)
 */
export const config = {
  matcher: ['/api/ads/:path*'],
};

/* ──────────── helpers ──────────── */

function constantTimeEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function parseIpList(raw: string): string[] {
  return raw
    .split(',')
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

function resolveClientIp(req: NextRequest): string | null {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  const xri = req.headers.get('x-real-ip');
  if (xri) return xri.trim();
  return null;
}
