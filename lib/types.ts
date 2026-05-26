/**
 * GAS から返ってくる広告 daily 行
 * (GAS 側 Sheets.gs HEADERS.RAW_DAILY と一致)
 */
export interface DailyRow {
  date: string;
  platform: string;
  advertiser_id: string;
  account_name: string;
  spend: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpm: number;
  cpc: number;
  reach: number;
  frequency: number;
  conversions: number;
  cpl: number;
}

export interface CampaignRow {
  date: string;
  platform: string;
  advertiser_id: string;
  account_name: string;
  campaign_id: string;
  campaign_name: string;
  spend: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpm: number;
  cpc: number;
  reach: number;
  frequency: number;
  conversions: number;
  cost_per_conv: number;
}

export interface AdGroupRow extends CampaignRow {
  adgroup_id: string;
  adgroup_name: string;
}

export interface AdRow extends AdGroupRow {
  ad_id: string;
  ad_name: string;
  video_p25: number;
  video_p50: number;
  video_p75: number;
  video_p100: number;
  video_watched_2s: number;
  video_watched_6s: number;
}

/** 日付別集計 (UI 内部用) */
export interface DailyAggregated {
  date: string;
  spend: number;
  impressions: number;
  clicks: number;
  conv: number;
  ctr: number;
  cpc: number;
  cpm: number;
  cpl: number;
}

/** エンティティ別集計 (Campaign/AdGroup/Ad) */
export interface EntityAggregated {
  id: string;
  name: string;
  /** Campaign で AdGroup/Ad 表示時に親階層を出すための任意フィールド */
  parents?: { campaign?: string; adgroup?: string };
  spend: number;
  impressions: number;
  clicks: number;
  conv: number;
  ctr: number;
  cpc: number;
  cpm: number;
  cpl: number;
  /** 最新日 / 前日 (前日比アラート用) */
  latestDay?: DayMetrics | null;
  prevDay?: DayMetrics | null;
  /** 期間内の日別系列 (詳細パネル/トレンドチャート用) */
  dailySeries: DayMetrics[];
}

export interface DayMetrics {
  date: string;
  spend: number;
  impressions: number;
  clicks: number;
  conv: number;
  ctr: number;
  cpc: number;
  cpm: number;
  cpl: number;
}

/** Ad 専用拡張 (動画指標・reach・frequency 付き) */
export interface AdAggregated extends EntityAggregated {
  parents: { campaign: string; adgroup: string };
  reach: number;
  frequency: number;
  video_p25: number;
  video_p50: number;
  video_p75: number;
  video_p100: number;
  video_watched_2s: number;
  video_watched_6s: number;
}

/** Ad テーブルのソート軸 */
export type AdSortKey = 'spend' | 'cpl' | 'ctr' | 'conv';

/** 期間 KPI トータル */
export interface KpiTotals {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr: number;
  cpc: number;
  cpm: number;
  cpl: number;
}

/** 内部 API レスポンス */
export interface ApiOk<T> { ok: true; type: string; data: T }
export interface ApiErr  { ok: false; error: string }
export type ApiResult<T> = ApiOk<T> | ApiErr;

/* ============================================================
   Settings (閾値 / アラート判定)
   ============================================================ */

export interface ThresholdSettings {
  /** CPL 上限 (¥) */
  cplMax: number;
  /** CTR 下限 (%) */
  ctrMin: number;
  /** CPC 上限 (¥) */
  cpcMax: number;
  /** CV ゼロ判定の最低消化額 (¥) */
  cvZeroSpendMin: number;
  /** Spend 急増率 (%) */
  spendSurgeRate: number;
  /** CPL 悪化率 (%) */
  cplWorsenRate: number;
}

/* ============================================================
   Alerts
   ============================================================ */

export type Severity = 'critical' | 'warning' | 'info';

export type AlertType =
  | 'CPL_EXCEED'
  | 'CTR_LOW'
  | 'CPC_HIGH'
  | 'CV_ZERO_HIGH_SPEND'
  | 'SPEND_SURGE'
  | 'CPL_WORSEN';

/** ダッシュボードで使うアラート 1 件 */
export interface AlertItem {
  id: string;
  severity: Severity;
  type: AlertType;
  /** 対象スコープ (daily / campaign / adgroup / ad) */
  scope: 'daily' | 'campaign' | 'adgroup' | 'ad';
  /** 対象エンティティ名 (キャンペーン名 / 広告名 / "日次トータル" 等) */
  targetName: string;
  /** UI 表示用の人間可読メッセージ */
  message: string;
  /** 数値メトリック名 (CPL / CTR / CPC / Spend / CV) */
  metric: string;
  /** 検知された実値 */
  value: number;
  /** 比較対象の閾値または前日値 */
  threshold: number;
  /** 検知対象日 */
  date: string;
}

/* ============================================================
   Date range
   ============================================================ */

export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '14d'
  | '30d'
  | 'this_month'
  | 'last_month'
  | 'custom';

export interface DateRange {
  preset: DateRangePreset;
  /** YYYY-MM-DD */
  startDate: string;
  /** YYYY-MM-DD */
  endDate: string;
  /** API ?days= で要求する日数 (start を覆うため余裕を持つ) */
  apiDays: number;
}

export interface CustomRange {
  start: string;
  end: string;
}

/* ============================================================
   Ad judgement
   ============================================================ */

export type AdJudgement = 'winner' | 'stop_candidate' | 'needs_improvement' | 'neutral';
