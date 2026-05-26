'use client';

/**
 * 詳細モーダル (Campaign / AdGroup / Ad 共通)
 *
 * 構成 (上から):
 *   Header
 *   KPI (8 カード)
 *   推移グラフ (5 mini charts)
 *   サブタブ [日別明細] [アラート N] [改善コメント] [動画 (Ad のみ)]
 *   サブタブ内容 (flex-grow, スクロール)
 *
 * 初期サブタブ: 日別明細
 */
import { useEffect, useMemo, useState } from 'react';
import { fmt } from '@/lib/format';
import {
  AD_JUDGEMENT_LABEL, AD_JUDGEMENT_STYLE,
  getImprovementComments, judgeAd, judgeAdReason,
} from '@/lib/alerts';
import { MiniTrendChart } from './MiniTrendChart';
import type {
  AdAggregated, AlertItem, EntityAggregated, Severity, ThresholdSettings,
} from '@/lib/types';

type Kind = 'campaign' | 'adgroup' | 'ad';
type SubTab = 'daily' | 'charts' | 'alerts' | 'comments' | 'video';

interface EntityDetailModalProps {
  kind: Kind;
  entity: EntityAggregated | AdAggregated;
  alerts: AlertItem[];
  settings: ThresholdSettings;
  onClose: () => void;
}

const KIND_LABEL: Record<Kind, string> = {
  campaign: 'Campaign',
  adgroup:  'Ad Group',
  ad:       'Ad',
};

const SEV_BADGE: Record<Severity, string> = {
  critical: 'bg-rose-500/15 text-rose-300',
  warning : 'bg-amber-500/15 text-amber-300',
  info    : 'bg-sky-500/15 text-sky-300',
};

export function EntityDetailModal({ kind, entity, alerts, settings, onClose }: EntityDetailModalProps) {
  const [tab, setTab] = useState<SubTab>('daily');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const isAd = kind === 'ad';
  const ad = isAd ? (entity as AdAggregated) : null;
  const judgment = ad ? judgeAd(ad, settings) : null;
  const reason = ad ? judgeAdReason(ad, settings) : null;
  const comments = useMemo(() => getImprovementComments(entity, settings), [entity, settings]);
  const series = entity.dailySeries;

  // このエンティティの全期間アラート
  const myAlerts = useMemo(
    () => alerts.filter(a => a.scope === kind && (a.id.split(':')[1] ?? '') === entity.id),
    [alerts, kind, entity.id],
  );

  // 最重大度
  const topSeverity: Severity | null = useMemo(() => {
    if (myAlerts.length === 0) return null;
    if (myAlerts.some(a => a.severity === 'critical')) return 'critical';
    if (myAlerts.some(a => a.severity === 'warning'))  return 'warning';
    return 'info';
  }, [myAlerts]);

  const parents = entity.parents;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="閉じる"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/70 backdrop-blur-sm"
      />
      <div className="relative flex h-[92vh] w-[96vw] max-w-[1400px] flex-col overflow-hidden rounded-lg border border-gray-800 bg-[#0a0b0f] shadow-2xl md:h-[88vh]">
        {/* Header */}
        <header className="flex shrink-0 items-start justify-between gap-2 border-b border-gray-800 px-3 py-2 md:px-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                {KIND_LABEL[kind]}
              </span>
              {judgment && (
                <span className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[10px] font-semibold ${AD_JUDGEMENT_STYLE[judgment]}`}>
                  {AD_JUDGEMENT_LABEL[judgment]}
                </span>
              )}
              {myAlerts.length > 0 && topSeverity && (
                <button
                  type="button"
                  onClick={() => setTab('alerts')}
                  className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold transition hover:opacity-80 ${SEV_BADGE[topSeverity]}`}
                  title="アラートタブへ"
                >
                  ⚠ Alerts <span className="opacity-80">{myAlerts.length}</span>
                </button>
              )}
              <span className="truncate font-mono text-[10px] text-gray-600" title={entity.id}>
                ID: {entity.id}
              </span>
            </div>
            <h2 className="mt-0.5 truncate text-sm font-semibold leading-tight text-gray-100 md:text-base" title={entity.name}>
              {entity.name}
            </h2>
            {parents && (parents.campaign || parents.adgroup) && (
              <div className="mt-0.5 truncate text-[10px] leading-tight text-gray-500">
                {parents.campaign && <><span className="text-gray-600">Campaign:</span> {parents.campaign}</>}
                {parents.campaign && parents.adgroup && <span className="mx-1.5 text-gray-700">/</span>}
                {parents.adgroup && <><span className="text-gray-600">Ad Group:</span> {parents.adgroup}</>}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-md border border-gray-700 px-2 py-0.5 text-xs text-gray-400 transition hover:border-gray-500 hover:text-gray-200"
            aria-label="閉じる"
          >
            ✕
          </button>
        </header>

        {/* KPI Grid */}
        <section className="grid shrink-0 grid-cols-4 gap-1.5 border-b border-gray-800/60 px-3 py-2 md:grid-cols-8 md:px-4">
          <Kpi label="Spend"  value={fmt.yen(entity.spend)} />
          <Kpi label="Imp"    value={fmt.num(entity.impressions)} />
          <Kpi label="Clicks" value={fmt.num(entity.clicks)} />
          <Kpi label="CTR"    value={fmt.pct(entity.ctr)} />
          <Kpi label="CPC"    value={fmt.yen(entity.cpc)} />
          <Kpi label="CPM"    value={fmt.yen(entity.cpm)} />
          <Kpi label="CV"     value={fmt.num(entity.conv)} />
          <Kpi label="CPL"    value={entity.cpl > 0 ? fmt.yen(entity.cpl) : '—'} />
        </section>

        {/* Subtabs */}
        <nav className="shrink-0 border-b border-gray-800/60 px-3 pt-2 md:px-4">
          <div className="inline-flex gap-0.5 rounded-md border border-gray-800 bg-[#13151f] p-0.5 text-[11px]">
            <SubTabButton active={tab === 'daily'} onClick={() => setTab('daily')}>
              日別明細
            </SubTabButton>
            <SubTabButton active={tab === 'charts'} onClick={() => setTab('charts')}>
              推移グラフ
            </SubTabButton>
            <SubTabButton active={tab === 'alerts'} onClick={() => setTab('alerts')}>
              アラート
              {myAlerts.length > 0 && (
                <span className="ml-1 rounded-full bg-rose-500/20 px-1 text-[9px] font-bold text-rose-300">
                  {myAlerts.length}
                </span>
              )}
            </SubTabButton>
            <SubTabButton active={tab === 'comments'} onClick={() => setTab('comments')}>
              改善コメント
            </SubTabButton>
            {isAd && (
              <SubTabButton active={tab === 'video'} onClick={() => setTab('video')}>
                動画 / リーチ
              </SubTabButton>
            )}
          </div>
        </nav>

        {/* Subtab content (fills remaining height, scrolls) */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {tab === 'daily'    && <DailyTab series={series} settings={settings} />}
          {tab === 'charts'   && <ChartsTab series={series} />}
          {tab === 'alerts'   && <AlertsTab alerts={myAlerts} />}
          {tab === 'comments' && <CommentsTab reason={reason} comments={comments} />}
          {tab === 'video' && ad && <VideoTab ad={ad} />}
        </div>
      </div>
    </div>
  );
}

/* ────────────────── Subtab contents ────────────────── */

function DailyTab({
  series, settings,
}: { series: EntityAggregated['dailySeries']; settings: ThresholdSettings }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto px-3 py-2 md:px-4">
      <div className="text-[10px] text-gray-500 mb-1">{series.length} 日</div>
      <table className="w-full min-w-[680px] table-fixed text-[11px] leading-tight">
        <thead className="sticky top-0 z-10 bg-[#13151f] shadow-[0_1px_0_rgba(75,85,99,0.4)]">
          <tr className="text-left text-[9px] uppercase tracking-wider text-gray-500">
            <th style={{ width: 96 }} className="px-2 py-1.5 font-semibold">Date</th>
            <th style={{ width: 88 }} className="px-2 py-1.5 text-right font-semibold">Spend</th>
            <th style={{ width: 72 }} className="px-2 py-1.5 text-right font-semibold">Imp</th>
            <th style={{ width: 56 }} className="px-2 py-1.5 text-right font-semibold">Clicks</th>
            <th style={{ width: 56 }} className="px-2 py-1.5 text-right font-semibold">CTR</th>
            <th style={{ width: 56 }} className="px-2 py-1.5 text-right font-semibold">CPC</th>
            <th style={{ width: 56 }} className="px-2 py-1.5 text-right font-semibold">CPM</th>
            <th style={{ width: 44 }} className="px-2 py-1.5 text-right font-semibold">CV</th>
            <th style={{ width: 80 }} className="px-2 py-1.5 text-right font-semibold">CPL</th>
            <th aria-hidden />
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-800/60">
          {series.length === 0 && (
            <tr><td colSpan={10} className="px-2 py-6 text-center text-[10px] text-gray-500">期間内のデータがありません</td></tr>
          )}
          {[...series].reverse().map(d => {
            const ctrCls = d.ctr === 0 ? 'text-gray-500'
              : d.ctr >= settings.ctrMin * 1.3 ? 'text-emerald-400'
              : d.ctr >= settings.ctrMin       ? 'text-amber-400'
              : 'text-rose-400';
            const cplCls = d.cpl === 0 ? 'text-gray-500'
              : d.cpl <= settings.cplMax * 0.6 ? 'text-emerald-400'
              : d.cpl <= settings.cplMax       ? 'text-amber-400'
              : 'text-rose-400';
            return (
              <tr key={d.date} className="hover:bg-white/[0.02]">
                <td className="px-2 py-1 tabular-nums text-gray-300 whitespace-nowrap">{d.date}</td>
                <td className="num px-2 py-1 text-right tabular-nums text-gray-200">{fmt.yen(d.spend)}</td>
                <td className="num px-2 py-1 text-right tabular-nums text-gray-400">{fmt.num(d.impressions)}</td>
                <td className="num px-2 py-1 text-right tabular-nums text-gray-400">{fmt.num(d.clicks)}</td>
                <td className={`num px-2 py-1 text-right tabular-nums ${ctrCls}`}>{fmt.pct(d.ctr)}</td>
                <td className="num px-2 py-1 text-right tabular-nums text-gray-300">{fmt.yen(d.cpc)}</td>
                <td className="num px-2 py-1 text-right tabular-nums text-gray-300">{fmt.yen(d.cpm)}</td>
                <td className="num px-2 py-1 text-right tabular-nums text-gray-200">{fmt.num(d.conv)}</td>
                <td className={`num px-2 py-1 text-right font-semibold tabular-nums ${cplCls}`}>
                  {d.cpl > 0 ? fmt.yen(d.cpl) : '—'}
                </td>
                <td aria-hidden />
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ChartsTab({ series }: { series: EntityAggregated['dailySeries'] }) {
  if (series.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-auto px-3 py-2 md:px-4">
        <div className="rounded-md border border-gray-800 bg-[#0f111a] p-6 text-center text-[11px] text-gray-500">
          期間内のデータがありません
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-0 flex-1 overflow-auto px-3 py-2 md:px-4">
      <div className="grid grid-cols-2 gap-1.5">
        <MiniTrendChart title="Spend" data={series} dataKey="spend" color="#a855f7" valueFormatter={fmt.yen} />
        <MiniTrendChart title="CTR"   data={series} dataKey="ctr"   color="#10b981" valueFormatter={v => fmt.pct(v)} />
        <MiniTrendChart title="CPC"   data={series} dataKey="cpc"   color="#f59e0b" valueFormatter={fmt.yen} />
        <MiniTrendChart title="CV"    data={series} dataKey="conv"  color="#3b82f6" valueFormatter={fmt.num} />
        <MiniTrendChart title="CPL"   data={series} dataKey="cpl"   color="#ec4899" valueFormatter={v => v > 0 ? fmt.yen(v) : '—'} />
      </div>
    </div>
  );
}

function AlertsTab({ alerts }: { alerts: AlertItem[] }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto px-3 py-2 md:px-4">
      {alerts.length === 0 ? (
        <div className="rounded-md border border-gray-800 bg-[#0f111a] p-6 text-center text-[11px] text-gray-500">
          ✓ 検知されているアラートはありません
        </div>
      ) : (
        <ul className="space-y-1 text-[11px]">
          {alerts.map(a => (
            <li key={a.id} className="flex items-start gap-2 rounded-md border border-gray-800/80 bg-[#0f111a] px-2 py-1.5">
              <span className={`mt-0.5 inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[9px] font-semibold ${SEV_BADGE[a.severity]}`}>
                {a.type}
              </span>
              <div className="min-w-0 flex-1 leading-snug">
                <div className="truncate text-gray-200" title={a.message}>{a.message}</div>
                <div className="mt-0.5 flex items-center gap-2 text-[10px] text-gray-500">
                  <span className="tabular-nums">{a.date}</span>
                  <span className="text-gray-700">·</span>
                  <span>{a.metric}: {a.value.toLocaleString()} / 閾値 {a.threshold.toLocaleString()}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CommentsTab({ reason, comments }: { reason: string | null; comments: string[] }) {
  return (
    <div className="min-h-0 flex-1 space-y-2 overflow-auto px-3 py-2 md:px-4">
      {reason && (
        <div className="rounded-md border border-gray-800 bg-[#0f111a] p-2.5">
          <SectionTitle>判定理由</SectionTitle>
          <p className="mt-1 text-[12px] leading-snug text-gray-300">{reason}</p>
        </div>
      )}
      <div className="rounded-md border border-gray-800 bg-[#0f111a] p-2.5">
        <SectionTitle>改善コメント</SectionTitle>
        <ul className="mt-1 list-disc space-y-1 pl-4 text-[12px] leading-snug text-gray-300">
          {comments.map((c, i) => <li key={i}>{c}</li>)}
        </ul>
      </div>
    </div>
  );
}

function VideoTab({ ad }: { ad: AdAggregated }) {
  return (
    <div className="min-h-0 flex-1 space-y-2 overflow-auto px-3 py-2 md:px-4">
      <div className="rounded-md border border-gray-800 bg-[#0f111a] p-2.5">
        <SectionTitle>動画視聴</SectionTitle>
        <div className="mt-1 grid grid-cols-3 gap-1.5 md:grid-cols-6">
          <Kpi label="2s View"  value={fmt.num(ad.video_watched_2s)} />
          <Kpi label="6s View"  value={fmt.num(ad.video_watched_6s)} />
          <Kpi label="V25"   value={fmt.num(ad.video_p25)} />
          <Kpi label="V50"   value={fmt.num(ad.video_p50)} />
          <Kpi label="V75"   value={fmt.num(ad.video_p75)} />
          <Kpi label="V100"  value={fmt.num(ad.video_p100)} />
        </div>
      </div>
      <div className="rounded-md border border-gray-800 bg-[#0f111a] p-2.5">
        <SectionTitle>リーチ</SectionTitle>
        <div className="mt-1 grid grid-cols-2 gap-1.5">
          <Kpi label="Reach"     value={fmt.num(ad.reach)} />
          <Kpi label="Frequency" value={ad.frequency > 0 ? ad.frequency.toFixed(2) : '—'} />
        </div>
      </div>
    </div>
  );
}

/* ────────────────── small UI primitives ────────────────── */

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[9px] font-semibold uppercase tracking-wider text-gray-500">{children}</div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-gray-800/70 bg-[#13151f] px-1.5 py-1 leading-tight">
      <div className="text-[8px] uppercase tracking-wider text-gray-500">{label}</div>
      <div className="num mt-0.5 truncate text-[12px] font-semibold tabular-nums text-gray-100">{value}</div>
    </div>
  );
}

function SubTabButton({
  active, onClick, children,
}: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors',
        active
          ? 'bg-sky-500/15 text-sky-300'
          : 'text-gray-400 hover:text-gray-200',
      ].join(' ')}
    >
      {children}
    </button>
  );
}
