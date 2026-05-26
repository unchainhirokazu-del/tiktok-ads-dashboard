import type {
  CampaignRow, AdGroupRow, AdRow,
  DailyRow, DailyAggregated, KpiTotals,
  EntityAggregated, DayMetrics, AdAggregated,
} from './types';

/* ──────────── dedup (GAS 重複行対策) ──────────── */

/**
 * キー関数で重複行を除去 (後勝ち)
 * GAS Sheets は appendRow ロジックやジョブリトライで (date, id) 同値の行が多重画されるケースがある
 */
export function dedupBy<T>(rows: readonly T[], keyFn: (r: T) => string): T[] {
  const seen = new Map<string, T>();
  for (const r of rows) seen.set(keyFn(r), r);
  return Array.from(seen.values());
}

/* ──────────── 期間トータル ──────────── */

export function aggregateTotals(rows: readonly { spend: number; impressions: number; clicks: number; conversions: number }[]): KpiTotals {
  let spend = 0, impressions = 0, clicks = 0, conversions = 0;
  for (const r of rows) {
    spend       += toNumber(r.spend);
    impressions += toNumber(r.impressions);
    clicks      += toNumber(r.clicks);
    conversions += toNumber(r.conversions);
  }
  return {
    spend,
    impressions,
    clicks,
    conversions,
    ctr: impressions > 0 ? (clicks / impressions) * 100 : 0,
    cpc: clicks > 0      ? spend / clicks : 0,
    cpm: impressions > 0 ? (spend / impressions) * 1000 : 0,
    cpl: conversions > 0 ? spend / conversions : 0,
  };
}

/* ──────────── 日付別合算 ──────────── */

export function aggregateByDate(rows: readonly DailyRow[]): DailyAggregated[] {
  const map = new Map<string, { spend: number; impressions: number; clicks: number; conv: number }>();
  for (const r of rows) {
    const cur = map.get(r.date) ?? { spend: 0, impressions: 0, clicks: 0, conv: 0 };
    cur.spend       += toNumber(r.spend);
    cur.impressions += toNumber(r.impressions);
    cur.clicks      += toNumber(r.clicks);
    cur.conv        += toNumber(r.conversions);
    map.set(r.date, cur);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, v]) => ({
      date,
      spend: v.spend,
      impressions: v.impressions,
      clicks: v.clicks,
      conv: v.conv,
      ctr: v.impressions > 0 ? (v.clicks / v.impressions) * 100 : 0,
      cpc: v.clicks > 0      ? v.spend / v.clicks : 0,
      cpm: v.impressions > 0 ? (v.spend / v.impressions) * 1000 : 0,
      cpl: v.conv > 0        ? v.spend / v.conv : 0,
    }));
}

/* ──────────── エンティティ別合算 (Campaign/AdGroup/Ad 共通) ──────────── */

/** EntityAggregated のための入力契約 */
interface EntityMetricRow {
  date: string;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
}

interface EntityKeyResolver<R> {
  /** 一意 ID */
  getId(r: R): string;
  /** 表示名 (id をフォールバックに) */
  getName(r: R): string;
  /** 親階層 (任意) */
  getParents?(r: R): { campaign?: string; adgroup?: string };
}

export function aggregateEntities<R extends EntityMetricRow>(
  rows: readonly R[],
  resolver: EntityKeyResolver<R>,
): EntityAggregated[] {
  const map = new Map<string, {
    id: string;
    name: string;
    parents?: { campaign?: string; adgroup?: string };
    spend: number;
    impressions: number;
    clicks: number;
    conv: number;
    days: Map<string, { spend: number; impressions: number; clicks: number; conv: number }>;
  }>();

  for (const r of rows) {
    const id = resolver.getId(r);
    if (!id) continue;
    const name = resolver.getName(r) || id;
    let cur = map.get(id);
    if (!cur) {
      cur = {
        id, name,
        parents: resolver.getParents?.(r),
        spend: 0, impressions: 0, clicks: 0, conv: 0,
        days: new Map(),
      };
      map.set(id, cur);
    }
    cur.spend       += toNumber(r.spend);
    cur.impressions += toNumber(r.impressions);
    cur.clicks      += toNumber(r.clicks);
    cur.conv        += toNumber(r.conversions);

    const dayBucket = cur.days.get(r.date) ?? { spend: 0, impressions: 0, clicks: 0, conv: 0 };
    dayBucket.spend       += toNumber(r.spend);
    dayBucket.impressions += toNumber(r.impressions);
    dayBucket.clicks      += toNumber(r.clicks);
    dayBucket.conv        += toNumber(r.conversions);
    cur.days.set(r.date, dayBucket);
  }

  return Array.from(map.values()).map(v => {
    const sortedDays = Array.from(v.days.entries()).sort(([a], [b]) => (a < b ? -1 : 1));
    const dayMetrics: DayMetrics[] = sortedDays.map(([date, d]) => buildDayMetrics(date, d));
    const latestDay = dayMetrics.length > 0 ? dayMetrics[dayMetrics.length - 1] ?? null : null;
    const prevDay   = dayMetrics.length > 1 ? dayMetrics[dayMetrics.length - 2] ?? null : null;
    return {
      id: v.id,
      name: v.name,
      parents: v.parents,
      spend: v.spend,
      impressions: v.impressions,
      clicks: v.clicks,
      conv: v.conv,
      ctr: v.impressions > 0 ? (v.clicks / v.impressions) * 100 : 0,
      cpc: v.clicks > 0      ? v.spend / v.clicks : 0,
      cpm: v.impressions > 0 ? (v.spend / v.impressions) * 1000 : 0,
      cpl: v.conv > 0        ? v.spend / v.conv : 0,
      latestDay,
      prevDay,
      dailySeries: dayMetrics,
    };
  });
}

function buildDayMetrics(
  date: string,
  d: { spend: number; impressions: number; clicks: number; conv: number },
): DayMetrics {
  return {
    date,
    spend: d.spend,
    impressions: d.impressions,
    clicks: d.clicks,
    conv: d.conv,
    ctr: d.impressions > 0 ? (d.clicks / d.impressions) * 100 : 0,
    cpc: d.clicks > 0      ? d.spend / d.clicks : 0,
    cpm: d.impressions > 0 ? (d.spend / d.impressions) * 1000 : 0,
    cpl: d.conv > 0        ? d.spend / d.conv : 0,
  };
}

/** 便利 wrappers */
export const aggregateCampaigns = (rows: readonly CampaignRow[]) =>
  aggregateEntities<CampaignRow>(rows, {
    getId: r => r.campaign_id,
    getName: r => r.campaign_name,
  });

export const aggregateAdGroups = (rows: readonly AdGroupRow[]) =>
  aggregateEntities<AdGroupRow>(rows, {
    getId: r => r.adgroup_id,
    getName: r => r.adgroup_name,
    getParents: r => ({ campaign: r.campaign_name }),
  });

/**
 * Ad 集計 (動画指標 / reach / frequency 込み)
 * - reach は単純合算 (重複ユーザーが日跨ぎで二重計上される近似)
 * - frequency は impressions / reach で再計算
 */
export function aggregateAds(rows: readonly AdRow[]): AdAggregated[] {
  interface Bucket {
    id: string;
    name: string;
    campaign: string;
    adgroup: string;
    spend: number;
    impressions: number;
    clicks: number;
    conv: number;
    reach: number;
    video_p25: number;
    video_p50: number;
    video_p75: number;
    video_p100: number;
    video_watched_2s: number;
    video_watched_6s: number;
    days: Map<string, { spend: number; impressions: number; clicks: number; conv: number }>;
  }
  const map = new Map<string, Bucket>();
  for (const r of rows) {
    if (!r.ad_id) continue;
    let cur = map.get(r.ad_id);
    if (!cur) {
      cur = {
        id: r.ad_id,
        name: r.ad_name || r.ad_id,
        campaign: r.campaign_name || '',
        adgroup: r.adgroup_name || '',
        spend: 0, impressions: 0, clicks: 0, conv: 0,
        reach: 0,
        video_p25: 0, video_p50: 0, video_p75: 0, video_p100: 0,
        video_watched_2s: 0, video_watched_6s: 0,
        days: new Map(),
      };
      map.set(r.ad_id, cur);
    }
    cur.spend            += toNumber(r.spend);
    cur.impressions      += toNumber(r.impressions);
    cur.clicks           += toNumber(r.clicks);
    cur.conv             += toNumber(r.conversions);
    cur.reach            += toNumber(r.reach);
    cur.video_p25        += toNumber(r.video_p25);
    cur.video_p50        += toNumber(r.video_p50);
    cur.video_p75        += toNumber(r.video_p75);
    cur.video_p100       += toNumber(r.video_p100);
    cur.video_watched_2s += toNumber(r.video_watched_2s);
    cur.video_watched_6s += toNumber(r.video_watched_6s);

    const day = cur.days.get(r.date) ?? { spend: 0, impressions: 0, clicks: 0, conv: 0 };
    day.spend       += toNumber(r.spend);
    day.impressions += toNumber(r.impressions);
    day.clicks      += toNumber(r.clicks);
    day.conv        += toNumber(r.conversions);
    cur.days.set(r.date, day);
  }

  return Array.from(map.values()).map(v => {
    const sortedDays = Array.from(v.days.entries()).sort(([a], [b]) => (a < b ? -1 : 1));
    const dailySeries = sortedDays.map(([date, d]) => buildDayMetrics(date, d));
    const latestDay = dailySeries.length > 0 ? dailySeries[dailySeries.length - 1] ?? null : null;
    const prevDay   = dailySeries.length > 1 ? dailySeries[dailySeries.length - 2] ?? null : null;
    return {
      id: v.id,
      name: v.name,
      parents: { campaign: v.campaign, adgroup: v.adgroup },
      spend: v.spend,
      impressions: v.impressions,
      clicks: v.clicks,
      conv: v.conv,
      ctr: v.impressions > 0 ? (v.clicks / v.impressions) * 100 : 0,
      cpc: v.clicks > 0      ? v.spend / v.clicks : 0,
      cpm: v.impressions > 0 ? (v.spend / v.impressions) * 1000 : 0,
      cpl: v.conv > 0        ? v.spend / v.conv : 0,
      reach: v.reach,
      frequency: v.reach > 0 ? v.impressions / v.reach : 0,
      video_p25: v.video_p25,
      video_p50: v.video_p50,
      video_p75: v.video_p75,
      video_p100: v.video_p100,
      video_watched_2s: v.video_watched_2s,
      video_watched_6s: v.video_watched_6s,
      latestDay,
      prevDay,
      dailySeries,
    };
  });
}

/* ──────────── delta ──────────── */

export function deltaPct(current: number, previous: number): number | null {
  if (!Number.isFinite(previous) || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

/* ──────────── util ──────────── */

function toNumber(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}
