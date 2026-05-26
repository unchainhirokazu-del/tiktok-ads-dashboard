/**
 * /api/ads/[type]  → GAS Web App を server-side で中継する
 *
 * 動的ルートで以下を全部受ける:
 *   /api/ads/daily?days=14&platform=tiktok&advertiser_id=xxx
 *   /api/ads/campaign?days=14
 *   /api/ads/adgroup?days=14
 *   /api/ads/ad?days=14
 *   /api/ads/accounts
 *   /api/ads/targets
 *   /api/ads/alerts
 *   /api/ads/health
 *
 * クライアントは:
 *   const res = await fetch('/api/ads/daily?days=14');
 *   const { ok, data } = await res.json();
 */

import { NextRequest, NextResponse } from 'next/server';
import { callGAS, GasError, isGasType } from '@/lib/gas-client';

// 許可するクエリパラメータの ホワイトリスト (任意拡張時はここに追加)
const PASS_THROUGH_PARAMS = ['days', 'platform', 'advertiser_id'] as const;

export async function GET(
  req: NextRequest,
  { params }: { params: { type: string } },
) {
  const type = params.type;
  if (!isGasType(type)) {
    return NextResponse.json(
      { ok: false, error: 'unknown_type' },
      { status: 400 },
    );
  }

  // 任意パラメータの抽出 (許可リスト経由)
  const search = req.nextUrl.searchParams;
  const pass: Record<string, string> = {};
  for (const key of PASS_THROUGH_PARAMS) {
    const v = search.get(key);
    if (v != null) pass[key] = v;
  }

  try {
    const data = await callGAS(type, pass);
    return NextResponse.json({ ok: true, type, data });
  } catch (e) {
    if (e instanceof GasError) {
      // GAS 側のエラー詳細はクライアントには code のみ返す
      const status = e.code === 'server_unconfigured' ? 500 : 502;
      return NextResponse.json({ ok: false, error: e.code }, { status });
    }
    console.error('[/api/ads/[type]] unexpected error', e);
    return NextResponse.json(
      { ok: false, error: 'internal_error' },
      { status: 500 },
    );
  }
}
