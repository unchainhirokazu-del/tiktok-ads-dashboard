'use client';

import { useMemo, useState } from 'react';
import { fmt } from '@/lib/format';
import { AD_JUDGEMENT_LABEL, AD_JUDGEMENT_STYLE, judgeAd } from '@/lib/alerts';
import type {
  AdAggregated, AdJudgement, AdSortKey,
  AlertItem, ThresholdSettings,
} from '@/lib/types';

interface AdTableProps {
  rows: AdAggregated[];
  alerts: AlertItem[];
  settings: ThresholdSettings;
  onSelect?: (ad: AdAggregated) => void;
}

type JudgeFilter = 'all' | AdJudgement;

const JUDGE_FILTERS: { id: JudgeFilter; label: string }[] = [
  { id: 'all',                label: 'All'    },
  { id: 'winner',             label: '勝ち'   },
  { id: 'stop_candidate',     label: '停止'   },
  { id: 'needs_improvement',  label: '要改善' },
];

const SORT_OPTIONS: { id: AdSortKey; label: string }[] = [
  { id: 'spend', label: 'Spend順' },
  { id: 'cpl',   label: 'CPL順 (低い順)' },
  { id: 'ctr',   label: 'CTR順 (高い順)' },
  { id: 'conv',  label: 'CV順' },
];

export function AdTable({ rows, alerts, settings, onSelect }: AdTableProps) {
  const [judgeFilter, setJudgeFilter] = useState<JudgeFilter>('all');
  const [sortKey, setSortKey] = useState<AdSortKey>('spend');
  const [search, setSearch] = useState('');
  const [campaignFilter, setCampaignFilter] = useState<string>('');
  const [adgroupFilter, setAdgroupFilter] = useState<string>('');

  // 判定を rows に付与
  const judged = useMemo(
    () => rows.map(r => ({ row: r, judge: judgeAd(r, settings) })),
    [rows, settings],
  );

  // 集計バッジ
  const allCounts = useMemo(() => judged.reduce<Record<AdJudgement, number>>(
    (acc, x) => { acc[x.judge] += 1; return acc; },
    { winner: 0, stop_candidate: 0, needs_improvement: 0, neutral: 0 },
  ), [judged]);

  // dropdown options (キャンペーン変更で広告グループは再計算)
  const campaignOptions = useMemo(
    () => uniqueSorted(rows.map(r => r.parents.campaign)),
    [rows],
  );
  const adgroupOptions = useMemo(() => {
    const src = campaignFilter
      ? rows.filter(r => r.parents.campaign === campaignFilter)
      : rows;
    return uniqueSorted(src.map(r => r.parents.adgroup));
  }, [rows, campaignFilter]);

  // ad scope のアラート件数 (id 抽出)
  const alertCountById = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of alerts) {
      if (a.scope !== 'ad') continue;
      const key = a.id.split(':')[1] ?? '';
      m.set(key, (m.get(key) ?? 0) + 1);
    }
    return m;
  }, [alerts]);

  // フィルタ + ソート
  const view = useMemo(() => {
    let list = judged;
    if (judgeFilter !== 'all') list = list.filter(x => x.judge === judgeFilter);
    if (campaignFilter)        list = list.filter(x => x.row.parents.campaign === campaignFilter);
    if (adgroupFilter)         list = list.filter(x => x.row.parents.adgroup === adgroupFilter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(x => x.row.name.toLowerCase().includes(q));
    }
    const cmp = sortComparator(sortKey);
    return [...list].sort((a, b) => cmp(a.row, b.row));
  }, [judged, judgeFilter, campaignFilter, adgroupFilter, search, sortKey]);

  const hasFilter = judgeFilter !== 'all' || campaignFilter !== '' || adgroupFilter !== '' || search !== '';

  return (
    <div className="glass-panel overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-col gap-1.5 border-b border-gray-800/80 px-3 py-1.5">
        {/* row 1: タイトル + 判定フィルタ */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[11px] font-semibold text-gray-200">広告別</span>
            <span className="text-[10px] text-gray-500">{view.length} / {rows.length}</span>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-1.5 text-[10px]">
            {JUDGE_FILTERS.map(f => {
              const count = f.id === 'all' ? rows.length : allCounts[f.id];
              const active = judgeFilter === f.id;
              const styleActive = f.id === 'all'
                ? 'border border-gray-500 bg-gray-700/40 text-gray-100'
                : AD_JUDGEMENT_STYLE[f.id as AdJudgement];
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setJudgeFilter(f.id)}
                  className={[
                    'rounded px-2 py-0.5 transition',
                    active
                      ? `${styleActive} font-semibold`
                      : 'border border-gray-800 bg-[#13151f] text-gray-400 hover:border-gray-600 hover:text-gray-200',
                  ].join(' ')}
                >
                  {f.label} <span className="opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* row 2: ソート/検索/フィルタ */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <label className="flex items-center gap-1 text-gray-500">
            並:
            <select
              value={sortKey}
              onChange={e => setSortKey(e.target.value as AdSortKey)}
              className="rounded border border-gray-800 bg-[#13151f] px-1.5 py-0.5 text-gray-200 outline-none focus:border-gray-600"
            >
              {SORT_OPTIONS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="広告名 検索"
            className="w-36 rounded border border-gray-800 bg-[#13151f] px-1.5 py-0.5 text-gray-200 outline-none placeholder:text-gray-600 focus:border-gray-600"
          />
          <select
            value={campaignFilter}
            onChange={e => { setCampaignFilter(e.target.value); setAdgroupFilter(''); }}
            className="max-w-[180px] truncate rounded border border-gray-800 bg-[#13151f] px-1.5 py-0.5 text-gray-200 outline-none focus:border-gray-600"
          >
            <option value="">すべてのキャンペーン</option>
            {campaignOptions.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select
            value={adgroupFilter}
            onChange={e => setAdgroupFilter(e.target.value)}
            className="max-w-[180px] truncate rounded border border-gray-800 bg-[#13151f] px-1.5 py-0.5 text-gray-200 outline-none focus:border-gray-600"
          >
            <option value="">すべての広告グループ</option>
            {adgroupOptions.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                setJudgeFilter('all');
                setCampaignFilter('');
                setAdgroupFilter('');
                setSearch('');
              }}
              className="rounded border border-gray-800 px-1.5 py-0.5 text-gray-500 transition hover:border-rose-500/40 hover:text-rose-300"
            >
              解除
            </button>
          )}
          <span className="ml-auto text-[9px] text-gray-600">行クリックで詳細</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1380px] table-fixed text-[11px] leading-tight">
          <thead className="bg-white/[0.02]">
            <tr className="text-left text-[9px] uppercase tracking-wider text-gray-500">
              <th style={{ width: 56  }} className="px-2 py-1 font-semibold">Status</th>
              <th style={{ width: 220 }} className="px-2 py-1 font-semibold">Ad</th>
              <th style={{ width: 150 }} className="px-2 py-1 font-semibold">Ad Group</th>
              <th style={{ width: 150 }} className="px-2 py-1 font-semibold">Campaign</th>
              <th style={{ width: 72  }} className="px-2 py-1 text-right font-semibold">Spend</th>
              <th style={{ width: 64  }} className="px-2 py-1 text-right font-semibold">Imp</th>
              <th style={{ width: 56  }} className="px-2 py-1 text-right font-semibold">Clicks</th>
              <th style={{ width: 56  }} className="px-2 py-1 text-right font-semibold">CTR</th>
              <th style={{ width: 56  }} className="px-2 py-1 text-right font-semibold">CPC</th>
              <th style={{ width: 56  }} className="px-2 py-1 text-right font-semibold">CPM</th>
              <th style={{ width: 44  }} className="px-2 py-1 text-right font-semibold">CV</th>
              <th style={{ width: 64  }} className="px-2 py-1 text-right font-semibold">CPL</th>
              <th style={{ width: 44  }} className="px-2 py-1 text-right font-semibold">Freq</th>
              <th style={{ width: 56  }} className="px-2 py-1 text-right font-semibold">Reach</th>
              <th style={{ width: 56  }} className="px-2 py-1 text-right font-semibold">2s View</th>
              <th style={{ width: 56  }} className="px-2 py-1 text-right font-semibold">6s View</th>
              <th style={{ width: 48  }} className="px-2 py-1 text-right font-semibold">V25</th>
              <th style={{ width: 48  }} className="px-2 py-1 text-right font-semibold">V50</th>
              <th style={{ width: 48  }} className="px-2 py-1 text-right font-semibold">V75</th>
              <th style={{ width: 48  }} className="px-2 py-1 text-right font-semibold">V100</th>
              <th aria-hidden />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/60">
            {view.length === 0 && (
              <tr>
                <td colSpan={21} className="px-3 py-6 text-center text-[10px] text-gray-500">
                  {rows.length === 0 ? '広告データがありません' : '条件に一致する広告がありません'}
                </td>
              </tr>
            )}
            {view.map(({ row: r, judge }) => {
              const cnt = alertCountById.get(r.id) ?? 0;
              const ctrCls = r.ctr === 0 ? 'text-gray-500'
                : r.ctr >= settings.ctrMin * 1.3 ? 'text-emerald-400'
                : r.ctr >= settings.ctrMin       ? 'text-amber-400'
                : 'text-rose-400';
              const cplCls = r.cpl === 0 ? 'text-gray-500'
                : r.cpl <= settings.cplMax * 0.6 ? 'text-emerald-400'
                : r.cpl <= settings.cplMax       ? 'text-amber-400'
                : 'text-rose-400';
              return (
                <tr
                  key={r.id}
                  onClick={onSelect ? () => onSelect(r) : undefined}
                  className={[
                    'transition-colors',
                    onSelect ? 'cursor-pointer hover:bg-white/[0.04]' : 'hover:bg-white/[0.02]',
                  ].join(' ')}
                >
                  <td className="px-2 py-0.5">
                    <span className={`inline-flex items-center rounded px-1 py-0.5 text-[9px] font-semibold ${AD_JUDGEMENT_STYLE[judge]}`}>
                      {AD_JUDGEMENT_LABEL[judge]}
                    </span>
                  </td>
                  <td className="overflow-hidden px-2 py-0.5 text-gray-200" title={`${r.name} (${r.id})`}>
                    <div className="flex items-center gap-1">
                      <span className="truncate whitespace-nowrap">{r.name}</span>
                      {cnt > 0 && (
                        <span className="shrink-0 rounded bg-rose-500/15 px-1 text-[9px] font-bold text-rose-300">⚠{cnt}</span>
                      )}
                    </div>
                  </td>
                  <td className="truncate whitespace-nowrap px-2 py-0.5 text-[10px] text-gray-500" title={r.parents.adgroup}>
                    {r.parents.adgroup || '—'}
                  </td>
                  <td className="truncate whitespace-nowrap px-2 py-0.5 text-[10px] text-gray-500" title={r.parents.campaign}>
                    {r.parents.campaign || '—'}
                  </td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-200">{fmt.yen(r.spend)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-400">{fmt.num(r.impressions)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-400">{fmt.num(r.clicks)}</td>
                  <td className={`num px-2 py-0.5 text-right tabular-nums ${ctrCls}`}>{fmt.pct(r.ctr)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-300">{fmt.yen(r.cpc)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-300">{fmt.yen(r.cpm)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-200">{fmt.num(r.conv)}</td>
                  <td className={`num px-2 py-0.5 text-right font-semibold tabular-nums ${cplCls}`}>
                    {r.cpl > 0 ? fmt.yen(r.cpl) : '—'}
                  </td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-400">{r.frequency > 0 ? r.frequency.toFixed(2) : '—'}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-400">{fmt.num(r.reach)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-400">{fmt.num(r.video_watched_2s)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-400">{fmt.num(r.video_watched_6s)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-400">{fmt.num(r.video_p25)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-400">{fmt.num(r.video_p50)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-400">{fmt.num(r.video_p75)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-400">{fmt.num(r.video_p100)}</td>
                  <td aria-hidden />
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

    </div>
  );
}

/* ──────────── 並び替え ──────────── */

function sortComparator(key: AdSortKey): (a: AdAggregated, b: AdAggregated) => number {
  switch (key) {
    case 'spend': return (a, b) => b.spend - a.spend;
    case 'ctr':   return (a, b) => b.ctr   - a.ctr;
    case 'conv':  return (a, b) => b.conv  - a.conv;
    case 'cpl':   return (a, b) => sortCplAsc(a.cpl, b.cpl);
  }
}

/** CPL 昇順 (0 = CV なしは末尾へ) */
function sortCplAsc(a: number, b: number): number {
  if (a === 0 && b === 0) return 0;
  if (a === 0) return 1;
  if (b === 0) return -1;
  return a - b;
}

function uniqueSorted(values: readonly string[]): string[] {
  const set = new Set<string>();
  for (const v of values) if (v) set.add(v);
  return Array.from(set).sort();
}
