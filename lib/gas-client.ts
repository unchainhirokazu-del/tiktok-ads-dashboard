/**
 * gas-client.ts
 * Next.js Server Routes から GAS Web App を呼ぶ共通クライアント。
 *
 * 設計:
 *   - token は server env (process.env.GAS_API_TOKEN) からのみ参照
 *   - ブラウザに token を絶対に出さない
 *   - 失敗時は分かりやすい Error を投げる (route.ts で 502 等にマッピング)
 *   - Next.js のキャッシュ機能 (revalidate) で GAS quota を抑制
 */

const GAS_TYPES = [
  'daily', 'campaign', 'adgroup', 'ad',
  'accounts', 'targets', 'alerts', 'memo', 'sync_log', 'health',
] as const;

export type GasType = typeof GAS_TYPES[number];

export function isGasType(s: string): s is GasType {
  return (GAS_TYPES as readonly string[]).includes(s);
}

export interface GasCallOptions {
  /** 上書きしたい場合のみ。デフォルトは env.GAS_FETCH_REVALIDATE */
  revalidate?: number;
  /** AbortSignal を伝播したい場合 */
  signal?: AbortSignal;
}

/**
 * GAS Web App を呼び出して data フィールドを返す。
 * 失敗時は Error を throw する。
 */
export async function callGAS<T = unknown>(
  type: GasType,
  params: Record<string, string> = {},
  opts: GasCallOptions = {},
): Promise<T> {
  const url = process.env.GAS_WEB_APP_URL;
  const token = process.env.GAS_API_TOKEN;
  if (!url || !token) {
    throw new GasError('server_unconfigured', 'GAS_WEB_APP_URL or GAS_API_TOKEN is not set');
  }

  const qs = new URLSearchParams({
    token,
    type,
    client_id: 'nextjs-server',
    // origin は Origin allowlist 用 (GAS 側 ORIGIN_ALLOWLIST と一致させる)
    origin: process.env.NEXT_PUBLIC_APP_ORIGIN ?? 'nextjs',
    ...params,
  });

  const revalidate = Number.isFinite(opts.revalidate)
    ? (opts.revalidate as number)
    : Number(process.env.GAS_FETCH_REVALIDATE ?? 60);

  const res = await fetch(`${url}?${qs.toString()}`, {
    method: 'GET',
    signal: opts.signal,
    // revalidate=0 にすると no-store、それ以外なら ISR キャッシュ
    next: revalidate > 0 ? { revalidate } : undefined,
    cache: revalidate > 0 ? undefined : 'no-store',
  });

  if (!res.ok) {
    throw new GasError(`gas_http_${res.status}`, `GAS returned HTTP ${res.status}`);
  }

  let json: { ok?: boolean; data?: T; error?: string };
  try {
    json = await res.json();
  } catch {
    throw new GasError('gas_invalid_json', 'GAS response is not valid JSON');
  }

  if (!json.ok) {
    throw new GasError(json.error ?? 'gas_error', `GAS error: ${json.error ?? 'unknown'}`);
  }

  return json.data as T;
}

export class GasError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'GasError';
    this.code = code;
  }
}
