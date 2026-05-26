# JOB PORT Ads Dashboard - Next.js 統合

Next.js 14 App Router × GAS Web App の中継 API プロジェクト。
ブラウザに token を露出させずに TikTok 広告データを取得する。

## 構成図

```
[ブラウザ]
    │  fetch('/api/ads/daily?days=7')
    ▼
[Next.js API Route]  ← token は process.env.GAS_API_TOKEN (server only)
    │  fetch('https://script.google.com/.../exec?token=xxx&type=daily&days=7')
    ▼
[GAS Web App]  ← v2.0 の token / rate limit / origin guard が動く
    ▼
[Google Spreadsheet]
    ▼
[TikTok Business API]
```

---

## ディレクトリ構成

```
nextjs-integration/
├── package.json              # Next.js 14, React 18, TypeScript
├── tsconfig.json             # strict + noUncheckedIndexedAccess
├── next.config.mjs           # 最小設定 (reactStrictMode: true)
├── .gitignore                # node_modules, .next, .env.local
├── .env.local.example        # 環境変数テンプレ (実 GAS URL 入り)
├── lib/
│   └── gas-client.ts         # GAS 共通クライアント (server only)
├── app/
│   ├── layout.tsx            # Root layout
│   ├── page.tsx              # トップページ (動作確認リンク集)
│   └── api/
│       └── ads/
│           └── [type]/
│               └── route.ts  # /api/ads/{daily|campaign|adgroup|ad|...} 動的ルート
└── README.md
```

---

## セットアップ (3ステップ)

### 1. 依存インストール

```bash
cd nextjs-integration
npm install
```

(`pnpm install` / `yarn` でも可)

### 2. 環境変数設定

```bash
cp .env.local.example .env.local
# .env.local をエディタで開き、GAS_API_TOKEN を実値に書き換え
```

`.env.local` (実値は記載例ではなく自分で書き換える):
```bash
GAS_WEB_APP_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
GAS_API_TOKEN=...                    # GAS Script Properties の API_TOKEN を貼付
GAS_FETCH_REVALIDATE=60
DASHBOARD_AUTH_USER=...              # ダッシュボード Basic Auth ユーザー
DASHBOARD_AUTH_PASSWORD=...          # ダッシュボード Basic Auth パスワード
# DASHBOARD_BEARER_TOKEN=...         # 任意 (curl / 自動化用)
```

⚠ **`NEXT_PUBLIC_` プレフィックスを絶対に付けない** (付けるとブラウザに露出)
⚠ **本ファイルや README に実 URL / token を書かない**。実値は `.env.local` (gitignore 済) or Vercel Env に。

### 3. GAS 側の Origin Allowlist 更新

GAS Script Properties:
```
ORIGIN_ALLOWLIST = http://localhost:3100,https://your-app.vercel.app
```

(`ORIGIN_ALLOWLIST` が未設定なら全 origin 許可になるので開発時はスキップ可)

### 4. 起動

```bash
npm run dev
```

ブラウザで http://localhost:3100 を開く → リンクから各 API を確認。

---

## API エンドポイント

| URL | GAS への変換 | 用途 |
|---|---|---|
| `/api/ads/daily?days=14` | `?type=daily&days=14` | 日次集計 |
| `/api/ads/campaign?days=14` | `?type=campaign&days=14` | キャンペーン |
| `/api/ads/adgroup?days=14` | `?type=adgroup&days=14` | 広告グループ |
| `/api/ads/ad?days=14` | `?type=ad&days=14` | 広告 |
| `/api/ads/accounts` | `?type=accounts` | アカウント一覧 |
| `/api/ads/targets` | `?type=targets` | 目標値 |
| `/api/ads/alerts` | `?type=alerts` | 異常アラート |
| `/api/ads/sync_log` | `?type=sync_log` | バッチ実行ログ |
| `/api/ads/health` | `?type=health` | ヘルスチェック |

### クエリパラメータ (パススルー)
| Key | 例 | 説明 |
|---|---|---|
| `days` | `7` / `14` / `30` | 取得期間 (1〜365) |
| `platform` | `tiktok` / `meta` | プラットフォーム絞込 |
| `advertiser_id` | `1234567890` | 特定アカウント絞込 |

---

## 動作確認 (curl)

```bash
# 1. 起動確認
curl http://localhost:3100/api/ads/health
# → {"ok":true,"type":"health","data":{"schema_version":"2.0.0",...}}

# 2. アカウント一覧
curl http://localhost:3100/api/ads/accounts
# → {"ok":true,"type":"accounts","data":[{"platform":"tiktok","advertiser_id":"...","account_name":"JOB PORT"}]}

# 3. 日次データ (過去7日)
curl 'http://localhost:3100/api/ads/daily?days=7'

# 4. キャンペーン別 (過去14日)
curl 'http://localhost:3100/api/ads/campaign?days=14'

# 5. 不正な type → 400
curl http://localhost:3100/api/ads/invalid_type
# → {"ok":false,"error":"unknown_type"}
```

---

## クライアントからの呼び出し例

### Server Component (推奨, 直接 callGAS を使う)
```tsx
// app/dashboard/page.tsx
import { callGAS } from '@/lib/gas-client';

interface DailyRow {
  date: string;
  spend: number;
  conversions: number;
  cpl: number;
}

export default async function Dashboard() {
  const daily = await callGAS<DailyRow[]>('daily', { days: '14' });
  return (
    <ul>
      {daily.map(r => (
        <li key={r.date}>{r.date}: ¥{r.spend.toLocaleString()} / CV {r.conversions} / CPL ¥{r.cpl}</li>
      ))}
    </ul>
  );
}
```

### Client Component (`/api/ads/*` 経由)
```tsx
'use client';
import { useEffect, useState } from 'react';

interface DailyRow { date: string; spend: number; conversions: number; }
interface ApiOk<T>   { ok: true;  type: string; data: T; }
interface ApiErr     { ok: false; error: string; }

export function DailyList() {
  const [rows, setRows] = useState<DailyRow[]>([]);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    fetch('/api/ads/daily?days=14')
      .then(r => r.json() as Promise<ApiOk<DailyRow[]> | ApiErr>)
      .then(j => { if (j.ok) setRows(j.data); else setErr(j.error); });
  }, []);
  if (err) return <p>エラー: {err}</p>;
  return <div>{rows.length} rows</div>;
}
```

---

## レスポンス形式

成功:
```json
{
  "ok": true,
  "type": "daily",
  "data": [
    { "date": "2026-05-25", "spend": 14200, "impressions": 12450, "clicks": 230, "conversions": 7, "cpl": 2028, ... }
  ]
}
```

失敗:
```json
{ "ok": false, "error": "unknown_type" }
```

| HTTP | error コード | 意味 |
|---|---|---|
| 400 | `unknown_type` | type が許可リストにない |
| 500 | `server_unconfigured` | env 未設定 |
| 502 | `gas_http_5xx` | GAS が 5xx を返した |
| 502 | `gas_invalid_json` | GAS レスポンス壊れている |
| 502 | `unauthorized` | GAS の token 検証失敗 (env の GAS_API_TOKEN 不一致) |
| 502 | `origin_not_allowed` | GAS の Origin allowlist に未登録 |
| 502 | `rate_limit` | GAS 側 throttle に達した |

---

## キャッシュ戦略

`GAS_FETCH_REVALIDATE` (秒) で Next.js の ISR キャッシュを制御:
- `60` (デフォルト): 1分間同じレスポンスを再利用 → GAS quota 節約
- `0`: 都度 GAS を叩く (リアルタイム性重視)
- `300` (5分): GAS への負荷をさらに減らす

dailyJob は朝7時にしか動かないので `300` でも十分実用的。

---

## TypeScript strict 設定

| オプション | 値 | 効果 |
|---|---|---|
| `strict` | `true` | strictNullChecks, noImplicitAny 等を全部 ON |
| `noUncheckedIndexedAccess` | `true` | 配列/オブジェクト index access 結果を `T \| undefined` に |
| `noImplicitOverride` | `true` | override メソッドに `override` キーワード必須 |
| `forceConsistentCasingInFileNames` | `true` | ファイル名大文字小文字不一致を禁止 |

`any` は使用禁止 (gas-client.ts は `unknown` + ジェネリクスで型安全化)。

---

## 認証 (middleware.ts)

### アクセスポリシー

| パス | 公開 / 保護 | 備考 |
| --- | --- | --- |
| `/dashboard` (画面) | **公開** | Vercel URL を知っていれば誰でも閲覧可。Basic Auth プロンプトは出ない |
| `/api/ads/*` (API) | **保護** | 外部からの直叩きは 401。同一オリジン (`/dashboard` 内 fetch) は素通し |

### `/api/ads/*` の防御階層 (上から順に評価)

| 順 | 判定 | 不一致時 | env |
| --- | --- | --- | --- |
| 0 | `Sec-Fetch-Site: same-origin` (ブラウザ自動付与) | スキップして次へ | — |
| 1 | **IP allowlist** (任意、本番のみ) | 403 Forbidden | `DASHBOARD_ALLOWED_IPS` |
| 2 | 認証情報の **設定有無** | prod=503 / dev=通過 | `DASHBOARD_AUTH_USER` + `DASHBOARD_AUTH_PASSWORD` or `DASHBOARD_BEARER_TOKEN` |
| 3 | **Basic Auth** または **Bearer Token** | 401 + `WWW-Authenticate` | 同上 |

→ `/dashboard` を開いたブラウザの fetch は (0) で素通し、curl は (0) を満たさず (1)〜(3) で弾く構造。

### Basic Auth の設定

ブラウザアクセス想定。

```bash
# .env.local (ローカル)
DASHBOARD_AUTH_USER=admin
DASHBOARD_AUTH_PASSWORD=$(openssl rand -base64 32)

# Vercel Env (本番) — Production + Preview に登録
#   DASHBOARD_AUTH_USER       = (任意のユーザー名)
#   DASHBOARD_AUTH_PASSWORD   = (openssl rand -base64 32 で生成した値)
```

### Bearer Token の設定 (任意)

curl / 自動化スクリプト想定。Basic Auth と併用可。

```bash
# .env.local
DASHBOARD_BEARER_TOKEN=$(openssl rand -hex 32)

# Vercel Env
#   DASHBOARD_BEARER_TOKEN    = (openssl rand -hex 32 で生成した値)
```

### IP allowlist の設定 (任意)

特定 IP からのみ許可したい場合に設定。**本番 (NODE_ENV=production) のみ有効**。ローカル開発では無効化される。

```bash
# Vercel Env のみ
DASHBOARD_ALLOWED_IPS=203.0.113.10,203.0.113.11
```

Vercel 環境では `x-forwarded-for` / `x-real-ip` ヘッダー左端を採用してクライアント IP を判定。

### 動作確認 (curl)

```bash
# 認証なし → 401
curl -i http://localhost:3100/api/ads/health

# Basic Auth
curl -u "$DASHBOARD_AUTH_USER:$DASHBOARD_AUTH_PASSWORD" http://localhost:3100/api/ads/health

# Bearer Token
curl -H "Authorization: Bearer $DASHBOARD_BEARER_TOKEN" http://localhost:3100/api/ads/health
```

---

## Vercel Environment Variables 登録ガイド

Production / Preview 両方に登録 (Development は任意):

| 変数名 | 必須 | 用途 |
| --- | --- | --- |
| `GAS_WEB_APP_URL` | ✅ | GAS Web App のデプロイ URL |
| `GAS_API_TOKEN` | ✅ | GAS Script Properties の API_TOKEN |
| `GAS_FETCH_REVALIDATE` | 推奨 | ISR キャッシュ秒数 (例: 60) |
| `DASHBOARD_AUTH_USER` | ✅ | Basic Auth ユーザー名 |
| `DASHBOARD_AUTH_PASSWORD` | ✅ | Basic Auth パスワード (32+文字) |
| `DASHBOARD_BEARER_TOKEN` | 任意 | curl / 自動化用 Bearer Token |
| `DASHBOARD_ALLOWED_IPS` | 任意 | カンマ区切り IP allowlist |

### ⚠ 絶対に守ること

- **`NEXT_PUBLIC_` プレフィックスを secret に付けない** (付けるとブラウザに露出 = 即漏洩)
- README / .env.local.example / コードに実値を書かない (本リポジトリは全てプレースホルダ化済)
- `.env.local` / `.env.production` は `.gitignore` 済 — `git status` で commit 候補に出ないことを毎回確認
- デプロイ後は **`rotateApiToken()` (GAS エディタで実行) して `GAS_API_TOKEN` を回転、Vercel Env を更新 → Redeploy**

---

## セキュリティチェックリスト

- [ ] `GAS_API_TOKEN` を `.env.local` に書き、Git にコミットしない (`.gitignore` 済)
- [ ] `DASHBOARD_AUTH_PASSWORD` / `DASHBOARD_BEARER_TOKEN` を `.env.local` に書き、Git にコミットしない
- [ ] Vercel/CF の env に `NEXT_PUBLIC_` プレフィックスを付けない
- [ ] `GAS_WEB_APP_URL` も Frontend に露出させない (Server Routes 経由のみ)
- [ ] GAS の `ORIGIN_ALLOWLIST` に Next.js デプロイ URL を登録
- [ ] 本番デプロイ後に Basic Auth プロンプトが出ることを確認
- [ ] 本番デプロイ後に `/api/ads/health` を未認証で叩いて 401 を確認
- [ ] 本番デプロイ後に `rotateApiToken()` (GAS) で token を回転、Vercel Env を更新

---

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `server_unconfigured` | env 未読込 | `.env.local` 作成 → dev server 再起動 |
| `unauthorized` | GAS_API_TOKEN 不一致 | GAS Script Properties の値と env を照合 |
| `origin_not_allowed` | Origin 未登録 | GAS の ORIGIN_ALLOWLIST に追加 (空なら全許可) |
| `gas_http_502` | GAS Web App URL 違い or デプロイ未完了 | URL 確認、GAS で再デプロイ |
| キャッシュが効きすぎる | `revalidate` 過大 | `GAS_FETCH_REVALIDATE=0` で都度取得 |
| `Module not found: @/lib/gas-client` | path alias 未認識 | `tsconfig.json` の `paths` を確認、dev server 再起動 |
| ローカル localhost で動かない | env 未読込 | `.env.local` 作成 → `npm run dev` 再起動 |

---

## デプロイ (Vercel 推奨)

```bash
# Vercel CLI
vercel deploy
# → Project Settings → Environment Variables に
#    GAS_WEB_APP_URL / GAS_API_TOKEN / GAS_FETCH_REVALIDATE を登録
```

Cloudflare Pages でもデプロイ可。`next.config.mjs` に `output: 'standalone'` 等の追加設定は不要。
