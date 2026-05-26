/**
 * alerts.ts - 異常検知 + 広告判定
 *
 * 入力: 集計済みエンティティ (Campaign/AdGroup/Ad) と Settings
 * 出力: AlertItem[] / AdJudgement
 *
 * 全ルールはユーザー側で閾値変更可能 (Settings)
 * - CPL_EXCEED         : CPL > cplMax (CV>0 のみ)
 * - CTR_LOW            : CTR < ctrMin (CTR>0 のみ)
 * - CPC_HIGH           : CPC > cpcMax
 * - CV_ZERO_HIGH_SPEND : CV=0 かつ Spend >= cvZeroSpendMin
 * - SPEND_SURGE        : 前日比 Spend +N% 以上 (spendSurgeRate)
 * - CPL_WORSEN         : 前日比 CPL +N% 以上 (cplWorsenRate)
 */
import type {
  AdJudgement, AlertItem, EntityAggregated, DailyAggregated, Severity,
  ThresholdSettings,
} from './types';

interface EvalSource {
  scope: AlertItem['scope'];
  id: string;
  name: string;
  date: string;
  spend: number;
  ctr: number;
  cpc: number;
  cpl: number;
  conv: number;
  prevSpend: number | null;
  prevCpl: number | null;
}

function evaluateOne(src: EvalSource, s: ThresholdSettings): AlertItem[] {
  const out: AlertItem[] = [];
  const { scope, id, name, date, spend, ctr, cpc, cpl, conv, prevSpend, prevCpl } = src;

  // CPL_EXCEED
  if (cpl > 0 && cpl > s.cplMax) {
    const sev: Severity = cpl > s.cplMax * 1.5 ? 'critical' : 'warning';
    out.push({
      id: `${scope}:${id}:cpl:${date}`,
      severity: sev,
      type: 'CPL_EXCEED',
      scope, targetName: name,
      message: `CPL ¥${Math.round(cpl).toLocaleString()} (上限 ¥${s.cplMax.toLocaleString()})`,
      metric: 'CPL', value: Math.round(cpl), threshold: s.cplMax, date,
    });
  }

  // CTR_LOW (CTR データがあるときのみ)
  if (ctr > 0 && ctr < s.ctrMin) {
    const sev: Severity = ctr < s.ctrMin * 0.5 ? 'critical' : 'warning';
    out.push({
      id: `${scope}:${id}:ctr:${date}`,
      severity: sev,
      type: 'CTR_LOW',
      scope, targetName: name,
      message: `CTR ${ctr.toFixed(2)}% (下限 ${s.ctrMin}%)`,
      metric: 'CTR', value: Number(ctr.toFixed(2)), threshold: s.ctrMin, date,
    });
  }

  // CPC_HIGH
  if (cpc > s.cpcMax) {
    const sev: Severity = cpc > s.cpcMax * 2 ? 'critical' : 'warning';
    out.push({
      id: `${scope}:${id}:cpc:${date}`,
      severity: sev,
      type: 'CPC_HIGH',
      scope, targetName: name,
      message: `CPC ¥${Math.round(cpc).toLocaleString()} (上限 ¥${s.cpcMax})`,
      metric: 'CPC', value: Math.round(cpc), threshold: s.cpcMax, date,
    });
  }

  // CV_ZERO_HIGH_SPEND
  if (conv === 0 && spend >= s.cvZeroSpendMin) {
    out.push({
      id: `${scope}:${id}:cvz:${date}`,
      severity: 'critical',
      type: 'CV_ZERO_HIGH_SPEND',
      scope, targetName: name,
      message: `Spend ¥${Math.round(spend).toLocaleString()} で CV 0`,
      metric: 'CV', value: 0, threshold: s.cvZeroSpendMin, date,
    });
  }

  // SPEND_SURGE
  if (prevSpend != null && prevSpend > 0) {
    const rate = ((spend - prevSpend) / prevSpend) * 100;
    if (rate >= s.spendSurgeRate) {
      const sev: Severity = rate >= s.spendSurgeRate * 2 ? 'critical' : 'warning';
      out.push({
        id: `${scope}:${id}:surge:${date}`,
        severity: sev,
        type: 'SPEND_SURGE',
        scope, targetName: name,
        message: `Spend +${rate.toFixed(0)}% (¥${Math.round(prevSpend).toLocaleString()} → ¥${Math.round(spend).toLocaleString()})`,
        metric: 'Spend', value: Math.round(spend), threshold: Math.round(prevSpend), date,
      });
    }
  }

  // CPL_WORSEN
  if (prevCpl != null && prevCpl > 0 && cpl > 0) {
    const rate = ((cpl - prevCpl) / prevCpl) * 100;
    if (rate >= s.cplWorsenRate) {
      const sev: Severity = rate >= s.cplWorsenRate * 2 ? 'critical' : 'warning';
      out.push({
        id: `${scope}:${id}:cplw:${date}`,
        severity: sev,
        type: 'CPL_WORSEN',
        scope, targetName: name,
        message: `CPL +${rate.toFixed(0)}% (¥${Math.round(prevCpl).toLocaleString()} → ¥${Math.round(cpl).toLocaleString()})`,
        metric: 'CPL', value: Math.round(cpl), threshold: Math.round(prevCpl), date,
      });
    }
  }

  return out;
}

/* ──────────── 入口関数 ──────────── */

export function evaluateDailyAlerts(byDate: DailyAggregated[], s: ThresholdSettings): AlertItem[] {
  if (byDate.length === 0) return [];
  const latest = byDate[byDate.length - 1];
  if (!latest) return [];
  const prev = byDate.length > 1 ? byDate[byDate.length - 2] ?? null : null;
  return evaluateOne({
    scope: 'daily',
    id: 'total',
    name: '日次トータル',
    date: latest.date,
    spend: latest.spend, ctr: latest.ctr, cpc: latest.cpc, cpl: latest.cpl, conv: latest.conv,
    prevSpend: prev?.spend ?? null,
    prevCpl: prev?.cpl ?? null,
  }, s);
}

export function evaluateEntityAlerts(
  entities: EntityAggregated[],
  scope: AlertItem['scope'],
  s: ThresholdSettings,
): AlertItem[] {
  const alerts: AlertItem[] = [];
  for (const e of entities) {
    const latest = e.latestDay;
    if (!latest) continue;
    const a = evaluateOne({
      scope, id: e.id, name: e.name, date: latest.date,
      spend: latest.spend, ctr: latest.ctr, cpc: latest.cpc, cpl: latest.cpl, conv: latest.conv,
      prevSpend: e.prevDay?.spend ?? null,
      prevCpl: e.prevDay?.cpl ?? null,
    }, s);
    alerts.push(...a);
  }
  return alerts;
}

/**
 * 各エンティティの "全日" についてアラート評価
 * 戻り値は (date × entity × ruleType) 単位の AlertItem[]
 * 日別ビューでアラート付き行を抽出するのに使う
 */
export function evaluateEntityDailyAlerts(
  entities: EntityAggregated[],
  scope: AlertItem['scope'],
  s: ThresholdSettings,
): AlertItem[] {
  const out: AlertItem[] = [];
  for (const e of entities) {
    const series = e.dailySeries;
    for (let i = 0; i < series.length; i++) {
      const day = series[i];
      if (!day) continue;
      const prev = i > 0 ? series[i - 1] ?? null : null;
      const a = evaluateOne({
        scope, id: e.id, name: e.name, date: day.date,
        spend: day.spend, ctr: day.ctr, cpc: day.cpc, cpl: day.cpl, conv: day.conv,
        prevSpend: prev?.spend ?? null,
        prevCpl: prev?.cpl ?? null,
      }, s);
      out.push(...a);
    }
  }
  return out;
}

/** 全アラート (重大度でソート) */
export function sortAlerts(alerts: AlertItem[]): AlertItem[] {
  const order: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };
  return [...alerts].sort((a, b) => {
    if (order[a.severity] !== order[b.severity]) return order[a.severity] - order[b.severity];
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.targetName.localeCompare(b.targetName);
  });
}

/* ──────────── Ad 判定 ──────────── */

/**
 * 広告 1 件の判定
 * - winner            : CTR >= 1.5 % かつ CPL <= 800
 * - stop_candidate    : Spend >= 3000 かつ CV = 0
 * - needs_improvement : CTR < 1.0 % または CPL > 1500
 * - neutral           : 上記いずれも該当せず
 */
export const AD_WINNER_CTR_MIN = 1.5;
export const AD_WINNER_CPL_MAX = 800;
export const AD_STOP_SPEND_MIN = 3000;

export function judgeAd(e: EntityAggregated, s: ThresholdSettings): AdJudgement {
  const { spend, ctr, cpl, conv } = e;
  if (spend >= AD_STOP_SPEND_MIN && conv === 0) return 'stop_candidate';
  if (ctr >= AD_WINNER_CTR_MIN && cpl > 0 && cpl <= AD_WINNER_CPL_MAX) return 'winner';
  if (ctr > 0 && ctr < s.ctrMin) return 'needs_improvement';
  if (cpl > 0 && cpl > s.cplMax) return 'needs_improvement';
  return 'neutral';
}

/** 判定理由テキスト */
export function judgeAdReason(
  e: { spend: number; ctr: number; cpl: number; conv: number },
  s: ThresholdSettings,
): string {
  const j = judgeAd(e as EntityAggregated, s);
  const yen = (n: number) => '¥' + Math.round(n).toLocaleString('en-US');
  switch (j) {
    case 'winner':
      return `CTR ${e.ctr.toFixed(2)}% ≥ ${AD_WINNER_CTR_MIN}% かつ CPL ${yen(e.cpl)} ≤ ${yen(AD_WINNER_CPL_MAX)}`;
    case 'stop_candidate':
      return `Spend ${yen(e.spend)} ≥ ${yen(AD_STOP_SPEND_MIN)} かつ CV = 0`;
    case 'needs_improvement': {
      const reasons: string[] = [];
      if (e.ctr > 0 && e.ctr < s.ctrMin) reasons.push(`CTR ${e.ctr.toFixed(2)}% が下限 ${s.ctrMin}% 未満`);
      if (e.cpl > 0 && e.cpl > s.cplMax)  reasons.push(`CPL ${yen(e.cpl)} が上限 ${yen(s.cplMax)} 超過`);
      return reasons.join(' / ') || 'CTR / CPL いずれかが要改善ライン';
    }
    case 'neutral':
      return '判定条件に該当せず (許容範囲内)';
  }
}

/** 改善コメント生成 (該当条件に応じて複数返却) */
export function getImprovementComments(
  e: { spend: number; ctr: number; cpc: number; cpl: number; conv: number },
  s: ThresholdSettings,
): string[] {
  const yen = (n: number) => '¥' + Math.round(n).toLocaleString('en-US');
  const out: string[] = [];
  if (e.spend >= s.cvZeroSpendMin && e.conv === 0) {
    out.push(`Spend ${yen(e.spend)} に対し CV が 0 件です。一時停止候補として検討してください。`);
  }
  if (e.ctr > 0 && e.ctr < s.ctrMin) {
    out.push(`CTR が ${e.ctr.toFixed(2)}% と低いため、冒頭3秒の訴求 (フック/サムネ) を変更してください。`);
  }
  if (e.cpc > s.cpcMax) {
    out.push(`CPC ${yen(e.cpc)} が高めです。ターゲット過剰絞り込み、またはクリエイティブ疲労の可能性があります。`);
  }
  if (e.cpl > 0 && e.cpl > s.cplMax) {
    out.push(`CPL ${yen(e.cpl)} が上限 ${yen(s.cplMax)} を超えています。LP / クリエイティブ訴求の改善を検討してください。`);
  }
  if (e.conv > 0 && e.cpl > 0 && e.cpl <= s.cplMax * 0.6) {
    out.push(`CPL ${yen(e.cpl)} と低水準で CV を獲得できています。予算増額の有力候補です。`);
  }
  if (out.length === 0) {
    out.push('現在の数値は許容範囲内です。配信を継続して経過観察してください。');
  }
  return out;
}

export const AD_JUDGEMENT_LABEL: Record<AdJudgement, string> = {
  winner            : '勝ち広告',
  stop_candidate    : '停止候補',
  needs_improvement : '要改善',
  neutral           : '—',
};

export const AD_JUDGEMENT_STYLE: Record<AdJudgement, string> = {
  winner            : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
  stop_candidate    : 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
  needs_improvement : 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
  neutral           : 'bg-gray-500/10 text-gray-400 border border-gray-700',
};
