'use client';

/**
 * 日別明細テーブル (date × entity の行を表示)
 * Campaign / AdGroup / Ad で共通利用。columns prop で表示列を切替。
 */
import { useMemo, useState } from 'react';
import { fmt } from '@/lib/format';
import type {
  AlertItem, CampaignRow, AdGroupRow, AdRow, ThresholdSettings,
} from '@/lib/types';

export type DailyKind = 'campaign' | 'adgroup' | 'ad';

interface DailyDetailTableProps {
  kind: DailyKind;
  rows: readonly (CampaignRow | AdGroupRow | AdRow)[];
  alerts: AlertItem[];
  settings: ThresholdSettings;
  /** 行クリック時 (任意) */
  onSelectRow?: (entityId: string) => void;
}

type SortKey = 'date_desc' | 'date_asc' | 'spend_desc' | 'cpl_asc';

const SORT_OPTIONS: { id: SortKey; label: string }[] = [
  { id: 'date_desc', label: '日付↓' },
  { id: 'date_asc',  label: '日付↑' },
  { id: 'spend_desc', label: 'Spend↓' },
  { id: 'cpl_asc',   label: 'CPL↑'  },
];

interface NormalizedRow {
  key: string;
  date: string;
  entityId: string;
  entityName: string;
  campaign_name: string;
  adgroup_name?: string;
  ad_name?: string;
  spend: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cpm: number;
  conversions: number;
  cpl: number;
  alertCount: number;
}

export function DailyDetailTable({ kind, rows, alerts, settings, onSelectRow }: DailyDetailTableProps) {
  const [sort, setSort]   = useState<SortKey>('date_desc');
  const [search, setSearch] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('');
  const [adgroupFilter, setAdgroupFilter] = useState('');
  const [alertsOnly, setAlertsOnly] = useState(false);

  // alert 索引: scope + entityId + date → count
  const alertIndex = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of alerts) {
      if (a.scope !== kind) continue;
      const entityId = a.id.split(':')[1] ?? '';
      const k = `${entityId}|${a.date}`;
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  }, [alerts, kind]);

  // 正規化 + (date, entity_id) でデデュープ (GAS 側で重複行が出るケース対策)
  // 同一キーが複数ある場合は後勝ち (最新書き込み優先)
  const normalized: NormalizedRow[] = useMemo(() => {
    const seen = new Map<string, NormalizedRow>();
    for (const r of rows) {
      const entityId =
        kind === 'campaign' ? r.campaign_id
        : kind === 'adgroup' ? (r as AdGroupRow).adgroup_id
        : (r as AdRow).ad_id;
      const entityName =
        kind === 'campaign' ? r.campaign_name
        : kind === 'adgroup' ? (r as AdGroupRow).adgroup_name
        : (r as AdRow).ad_name;
      const conv = Number(r.conversions ?? 0);
      const spend = Number(r.spend ?? 0);
      const key = `${r.date}|${entityId}`;
      seen.set(key, {
        key,
        date: r.date,
        entityId: entityId || '',
        entityName: entityName || entityId || '',
        campaign_name: r.campaign_name ?? '',
        adgroup_name: 'adgroup_name' in r ? r.adgroup_name : undefined,
        ad_name: 'ad_name' in r ? r.ad_name : undefined,
        spend,
        impressions: Number(r.impressions ?? 0),
        clicks: Number(r.clicks ?? 0),
        ctr: Number(r.ctr ?? 0),
        cpc: Number(r.cpc ?? 0),
        cpm: Number(r.cpm ?? 0),
        conversions: conv,
        cpl: conv > 0 ? spend / conv : 0,
        alertCount: alertIndex.get(`${entityId}|${r.date}`) ?? 0,
      });
    }
    return Array.from(seen.values());
  }, [rows, kind, alertIndex]);

  const campaignOptions = useMemo(
    () => uniqueSorted(normalized.map(n => n.campaign_name)),
    [normalized],
  );
  const adgroupOptions = useMemo(() => {
    const src = campaignFilter
      ? normalized.filter(n => n.campaign_name === campaignFilter)
      : normalized;
    return uniqueSorted(src.map(n => n.adgroup_name ?? ''));
  }, [normalized, campaignFilter]);

  const view = useMemo(() => {
    let list = normalized;
    if (campaignFilter) list = list.filter(n => n.campaign_name === campaignFilter);
    if (adgroupFilter && kind !== 'campaign') {
      list = list.filter(n => n.adgroup_name === adgroupFilter);
    }
    if (alertsOnly) list = list.filter(n => n.alertCount > 0);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(n =>
        n.entityName.toLowerCase().includes(q)
        || n.campaign_name.toLowerCase().includes(q)
        || (n.adgroup_name?.toLowerCase().includes(q) ?? false),
      );
    }
    const cmp = comparator(sort);
    return [...list].sort(cmp);
  }, [normalized, sort, search, campaignFilter, adgroupFilter, alertsOnly, kind]);

  const hasFilter =
    sort !== 'date_desc' || search !== '' ||
    campaignFilter !== '' || adgroupFilter !== '' || alertsOnly;

  return (
    <div className="glass-panel overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-col gap-1.5 border-b border-gray-800/80 px-3 py-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[11px] font-semibold text-gray-200">日別明細</span>
            <span className="text-[10px] text-gray-500">{view.length} / {normalized.length}</span>
          </div>
          <label className="ml-auto flex items-center gap-1 text-[10px] text-gray-400">
            <input
              type="checkbox"
              checked={alertsOnly}
              onChange={e => setAlertsOnly(e.target.checked)}
              className="h-3 w-3 accent-rose-500"
            />
            アラートのみ
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <label className="flex items-center gap-1 text-gray-500">
            並:
            <select
              value={sort}
              onChange={e => setSort(e.target.value as SortKey)}
              className="rounded border border-gray-800 bg-[#13151f] px-1.5 py-0.5 text-gray-200 outline-none focus:border-gray-600"
            >
              {SORT_OPTIONS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </label>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="名前で検索"
            className="w-36 rounded border border-gray-800 bg-[#13151f] px-1.5 py-0.5 text-gray-200 outline-none placeholder:text-gray-600 focus:border-gray-600"
          />
          <select
            value={campaignFilter}
            onChange={e => { setCampaignFilter(e.target.value); setAdgroupFilter(''); }}
            className="max-w-[170px] truncate rounded border border-gray-800 bg-[#13151f] px-1.5 py-0.5 text-gray-200 outline-none focus:border-gray-600"
          >
            <option value="">すべてのキャンペーン</option>
            {campaignOptions.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          {kind !== 'campaign' && (
            <select
              value={adgroupFilter}
              onChange={e => setAdgroupFilter(e.target.value)}
              className="max-w-[170px] truncate rounded border border-gray-800 bg-[#13151f] px-1.5 py-0.5 text-gray-200 outline-none focus:border-gray-600"
            >
              <option value="">すべての広告グループ</option>
              {adgroupOptions.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          )}
          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                setSort('date_desc');
                setSearch('');
                setCampaignFilter('');
                setAdgroupFilter('');
                setAlertsOnly(false);
              }}
              className="rounded border border-gray-800 px-1.5 py-0.5 text-gray-500 transition hover:border-rose-500/40 hover:text-rose-300"
            >
              解除
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] table-fixed text-[11px] leading-tight">
          <thead className="bg-white/[0.02]">
            <tr className="text-left text-[9px] uppercase tracking-wider text-gray-500">
              <th style={{ width: 88 }}  className="px-2 py-1 font-semibold">Date</th>
              {kind !== 'campaign' && (
                <th style={{ width: 150 }} className="px-2 py-1 font-semibold">Campaign</th>
              )}
              {kind === 'adgroup' && (
                <th style={{ width: 150 }} className="px-2 py-1 font-semibold">Ad Group</th>
              )}
              {kind === 'ad' && (
                <>
                  <th style={{ width: 150 }} className="px-2 py-1 font-semibold">Ad Group</th>
                  <th style={{ width: 180 }} className="px-2 py-1 font-semibold">Ad</th>
                </>
              )}
              {kind === 'campaign' && (
                <th style={{ width: 180 }} className="px-2 py-1 font-semibold">Campaign</th>
              )}
              <th style={{ width: 80 }} className="px-2 py-1 text-right font-semibold">Spend</th>
              <th style={{ width: 64 }} className="px-2 py-1 text-right font-semibold">Imp</th>
              <th style={{ width: 56 }} className="px-2 py-1 text-right font-semibold">Clicks</th>
              <th style={{ width: 56 }} className="px-2 py-1 text-right font-semibold">CTR</th>
              <th style={{ width: 56 }} className="px-2 py-1 text-right font-semibold">CPC</th>
              <th style={{ width: 56 }} className="px-2 py-1 text-right font-semibold">CPM</th>
              <th style={{ width: 44 }} className="px-2 py-1 text-right font-semibold">CV</th>
              <th style={{ width: 64 }} className="px-2 py-1 text-right font-semibold">CPL</th>
              <th style={{ width: 36 }} className="px-2 py-1 text-right font-semibold">⚠</th>
              <th aria-hidden />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/60">
            {view.length === 0 && (
              <tr>
                <td colSpan={20} className="px-3 py-6 text-center text-[10px] text-gray-500">
                  {normalized.length === 0 ? '日別データがありません' : '条件に一致する行がありません'}
                </td>
              </tr>
            )}
            {view.map(n => {
              const ctrCls = n.ctr === 0 ? 'text-gray-500'
                : n.ctr >= settings.ctrMin * 1.3 ? 'text-emerald-400'
                : n.ctr >= settings.ctrMin       ? 'text-amber-400'
                : 'text-rose-400';
              const cplCls = n.cpl === 0 ? 'text-gray-500'
                : n.cpl <= settings.cplMax * 0.6 ? 'text-emerald-400'
                : n.cpl <= settings.cplMax       ? 'text-amber-400'
                : 'text-rose-400';
              return (
                <tr
                  key={n.key}
                  onClick={onSelectRow ? () => onSelectRow(n.entityId) : undefined}
                  className={[
                    'transition-colors',
                    onSelectRow ? 'cursor-pointer hover:bg-white/[0.04]' : 'hover:bg-white/[0.02]',
                  ].join(' ')}
                >
                  <td className="px-2 py-0.5 tabular-nums text-gray-300 whitespace-nowrap">{n.date}</td>
                  {kind === 'campaign' && (
                    <td className="overflow-hidden truncate whitespace-nowrap px-2 py-0.5 text-gray-200" title={n.entityName}>
                      {n.entityName}
                    </td>
                  )}
                  {kind === 'adgroup' && (
                    <>
                      <td className="overflow-hidden truncate whitespace-nowrap px-2 py-0.5 text-[10px] text-gray-500" title={n.campaign_name}>
                        {n.campaign_name || '—'}
                      </td>
                      <td className="overflow-hidden truncate whitespace-nowrap px-2 py-0.5 text-gray-200" title={n.entityName}>
                        {n.entityName}
                      </td>
                    </>
                  )}
                  {kind === 'ad' && (
                    <>
                      <td className="overflow-hidden truncate whitespace-nowrap px-2 py-0.5 text-[10px] text-gray-500" title={n.campaign_name}>
                        {n.campaign_name || '—'}
                      </td>
                      <td className="overflow-hidden truncate whitespace-nowrap px-2 py-0.5 text-[10px] text-gray-500" title={n.adgroup_name ?? ''}>
                        {n.adgroup_name || '—'}
                      </td>
                      <td className="overflow-hidden truncate whitespace-nowrap px-2 py-0.5 text-gray-200" title={n.entityName}>
                        {n.entityName}
                      </td>
                    </>
                  )}
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-200">{fmt.yen(n.spend)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-400">{fmt.num(n.impressions)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-400">{fmt.num(n.clicks)}</td>
                  <td className={`num px-2 py-0.5 text-right tabular-nums ${ctrCls}`}>{fmt.pct(n.ctr)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-300">{fmt.yen(n.cpc)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-300">{fmt.yen(n.cpm)}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-200">{fmt.num(n.conversions)}</td>
                  <td className={`num px-2 py-0.5 text-right font-semibold tabular-nums ${cplCls}`}>
                    {n.cpl > 0 ? fmt.yen(n.cpl) : '—'}
                  </td>
                  <td className="px-2 py-0.5 text-right">
                    {n.alertCount > 0
                      ? <span className="rounded bg-rose-500/15 px-1 text-[9px] font-bold text-rose-300">{n.alertCount}</span>
                      : <span className="text-gray-700">·</span>
                    }
                  </td>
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

function comparator(key: SortKey): (a: NormalizedRow, b: NormalizedRow) => number {
  switch (key) {
    case 'date_desc':  return (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.spend - a.spend);
    case 'date_asc':   return (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.spend - a.spend);
    case 'spend_desc': return (a, b) => b.spend - a.spend;
    case 'cpl_asc':    return (a, b) => {
      if (a.cpl === 0 && b.cpl === 0) return 0;
      if (a.cpl === 0) return 1;
      if (b.cpl === 0) return -1;
      return a.cpl - b.cpl;
    };
  }
}

function uniqueSorted(values: readonly string[]): string[] {
  const set = new Set<string>();
  for (const v of values) if (v) set.add(v);
  return Array.from(set).sort();
}
