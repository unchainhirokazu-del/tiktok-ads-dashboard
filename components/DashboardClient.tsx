'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Tabs, type TabId } from './Tabs';
import { DateRangeFilter } from './DateRangeFilter';
import { KpiGrid } from './KpiGrid';
import { TrendChart } from './TrendChart';
import { DailyTable } from './DailyTable';
import { CampaignTable } from './CampaignTable';
import { AdGroupTable } from './AdGroupTable';
import { AdTable } from './AdTable';
import { AlertsTable } from './AlertsTable';
import { SettingsPanel } from './SettingsPanel';
import { ViewToggle, type ViewMode } from './ViewToggle';
import { DailyDetailTable, type DailyKind } from './DailyDetailTable';
import { EntityDetailModal } from './EntityDetailModal';

import { aggregateAds, aggregateAdGroups, aggregateByDate, aggregateCampaigns, aggregateTotals, dedupBy } from '@/lib/aggregate';
import { evaluateDailyAlerts, evaluateEntityAlerts, evaluateEntityDailyAlerts, sortAlerts } from '@/lib/alerts';
import { buildDateRange, filterByDateRange } from '@/lib/date-range';
import { DEFAULT_SETTINGS, loadSettings, resetSettings, saveSettings } from '@/lib/settings';
import { fmt } from '@/lib/format';
import type {
  AdAggregated, AdGroupRow, AdRow, AlertItem, ApiResult, CampaignRow,
  CustomRange, DailyAggregated, DailyRow, DateRangePreset,
  EntityAggregated, KpiTotals, ThresholdSettings,
} from '@/lib/types';

const COLORS = {
  spend: '#a855f7',
  ctr  : '#10b981',
  conv : '#3b82f6',
  cpc  : '#f59e0b',
} as const;

interface FetchedData {
  daily: DailyRow[];
  campaign: CampaignRow[];
  adgroup: AdGroupRow[];
  ad: AdRow[];
}

const EMPTY_DATA: FetchedData = { daily: [], campaign: [], adgroup: [], ad: [] };

const EMPTY_TOTALS: KpiTotals = {
  spend: 0, impressions: 0, clicks: 0, conversions: 0,
  ctr: 0, cpc: 0, cpm: 0, cpl: 0,
};

export default function DashboardClient() {
  const [activeTab, setActiveTab] = useState<TabId>('daily');
  const [preset, setPreset] = useState<DateRangePreset>('14d');
  const [custom, setCustom] = useState<CustomRange>({ start: '', end: '' });
  const [settings, setSettings] = useState<ThresholdSettings>(DEFAULT_SETTINGS);
  const [data, setData] = useState<FetchedData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  // Settings は mount 時に localStorage から復元
  useEffect(() => {
    setSettings(loadSettings());
  }, []);

  const dateRange = useMemo(() => buildDateRange(preset, custom), [preset, custom]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const days = dateRange.apiDays;
      const types: Array<keyof FetchedData> = ['daily', 'campaign', 'adgroup', 'ad'];
      const responses = await Promise.all(
        types.map(t => fetch(`/api/ads/${t}?days=${days}`, { cache: 'no-store' })),
      );
      const next: FetchedData = { ...EMPTY_DATA };
      for (let i = 0; i < types.length; i++) {
        const t = types[i];
        const r = responses[i];
        if (!t || !r) continue;
        if (!r.ok) throw new Error(`${t}: HTTP ${r.status}`);
        const json = (await r.json()) as ApiResult<unknown>;
        if (!json.ok) throw new Error(`${t}: ${json.error}`);
        // GAS 側 (date, id) 重複行を fetch 直後に除去
        if (t === 'daily') {
          next.daily = dedupBy(json.data as DailyRow[], r => `${r.date}|${r.advertiser_id}`);
        } else if (t === 'campaign') {
          next.campaign = dedupBy(json.data as CampaignRow[], r => `${r.date}|${r.campaign_id}`);
        } else if (t === 'adgroup') {
          next.adgroup = dedupBy(json.data as AdGroupRow[], r => `${r.date}|${r.adgroup_id}`);
        } else if (t === 'ad') {
          next.ad = dedupBy(json.data as AdRow[], r => `${r.date}|${r.ad_id}`);
        }
      }
      setData(next);
      setLastSyncedAt(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'unknown error');
    } finally {
      setLoading(false);
    }
  }, [dateRange.apiDays]);

  useEffect(() => { void load(); }, [load]);

  // 日付フィルター済みデータ (API は ?days= だけなのでフロントで再フィルタ)
  const filtered = useMemo(() => ({
    daily   : filterByDateRange(data.daily,    dateRange),
    campaign: filterByDateRange(data.campaign, dateRange),
    adgroup : filterByDateRange(data.adgroup,  dateRange),
    ad      : filterByDateRange(data.ad,       dateRange),
  }), [data, dateRange]);

  // 集計
  const view = useMemo(() => {
    const byDay      = aggregateByDate(filtered.daily);
    const totals     = filtered.daily.length > 0 ? aggregateTotals(filtered.daily) : EMPTY_TOTALS;
    const latest     = byDay.length > 0 ? byDay[byDay.length - 1] ?? null : null;
    const prev       = byDay.length > 1 ? byDay[byDay.length - 2] ?? null : null;
    const campaigns  = aggregateCampaigns(filtered.campaign);
    const adgroups   = aggregateAdGroups(filtered.adgroup);
    const ads        = aggregateAds(filtered.ad);
    return { byDay, totals, latest, prev, campaigns, adgroups, ads };
  }, [filtered]);

  // アラート算定 (最新日基準: 一覧バッジ用)
  const alerts: AlertItem[] = useMemo(() => {
    const a: AlertItem[] = [
      ...evaluateDailyAlerts(view.byDay, settings),
      ...evaluateEntityAlerts(view.campaigns, 'campaign', settings),
      ...evaluateEntityAlerts(view.adgroups,  'adgroup',  settings),
      ...evaluateEntityAlerts(view.ads,       'ad',       settings),
    ];
    return sortAlerts(a);
  }, [view.byDay, view.campaigns, view.adgroups, view.ads, settings]);

  // 日別アラート (詳細モーダル / 日別ビュー用 - 全期間×全エンティティ)
  const dailyAlerts: AlertItem[] = useMemo(() => [
    ...evaluateEntityDailyAlerts(view.campaigns, 'campaign', settings),
    ...evaluateEntityDailyAlerts(view.adgroups,  'adgroup',  settings),
    ...evaluateEntityDailyAlerts(view.ads,       'ad',       settings),
  ], [view.campaigns, view.adgroups, view.ads, settings]);

  const handleSaveSettings = useCallback((s: ThresholdSettings) => {
    setSettings(s);
    saveSettings(s);
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    resetSettings();
  }, []);

  const hasData =
    filtered.daily.length > 0 ||
    filtered.campaign.length > 0 ||
    filtered.adgroup.length > 0 ||
    filtered.ad.length > 0;

  return (
    <main className="mx-auto max-w-[1500px] px-2 py-2 md:px-3 md:py-3">
      <Header
        preset={preset}
        custom={custom}
        onRangeChange={(p, c) => { setPreset(p); setCustom(c); }}
        onReload={() => void load()}
        loading={loading}
        lastSyncedAt={lastSyncedAt}
        startDate={dateRange.startDate}
        endDate={dateRange.endDate}
      />

      <nav className="mt-2">
        <Tabs active={activeTab} onChange={setActiveTab} alertCount={alerts.length} />
      </nav>

      {error && (
        <ErrorBanner message={error} onRetry={() => void load()} className="mt-2" />
      )}

      <section className="mt-2">
        {activeTab === 'daily'    && <DailyTabView    view={view} loading={loading} hasData={hasData} settings={settings} />}
        {activeTab === 'campaign' && <CampaignTabView entities={view.campaigns} dailyRows={filtered.campaign} loading={loading} alerts={alerts} dailyAlerts={dailyAlerts} settings={settings} />}
        {activeTab === 'adgroup'  && <AdGroupTabView  entities={view.adgroups}  dailyRows={filtered.adgroup}  loading={loading} alerts={alerts} dailyAlerts={dailyAlerts} settings={settings} />}
        {activeTab === 'ad'       && <AdTabView       entities={view.ads}       dailyRows={filtered.ad}       loading={loading} alerts={alerts} dailyAlerts={dailyAlerts} settings={settings} />}
        {activeTab === 'alerts'   && <AlertsTabView   alerts={alerts}           loading={loading} />}
        {activeTab === 'settings' && <SettingsPanel   current={settings} onSave={handleSaveSettings} onReset={handleResetSettings} />}
      </section>
    </main>
  );
}

/* ────────────────── Tab views ────────────────── */

interface DailyTabViewProps {
  view: {
    byDay: DailyAggregated[]; totals: KpiTotals;
    latest: DailyAggregated | null; prev: DailyAggregated | null;
  };
  loading: boolean;
  hasData: boolean;
  settings: ThresholdSettings;
}

function DailyTabView({ view, loading, hasData, settings }: DailyTabViewProps) {
  const [sub, setSub] = useState<'list' | 'charts'>('list');
  if (loading && !hasData) return <SkeletonBlock />;
  if (!hasData) return <EmptyState />;
  return (
    <div className="space-y-2">
      <KpiGrid totals={view.totals} latest={view.latest} prev={view.prev} settings={settings} />

      {/* Sub-toggle: 明細 (default) / 推移グラフ */}
      <div className="flex items-center gap-2">
        <div className="inline-flex gap-0.5 rounded-md border border-gray-800 bg-[#13151f] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setSub('list')}
            className={`rounded px-2.5 py-1 font-medium transition-colors ${
              sub === 'list' ? 'bg-sky-500/15 text-sky-300' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            日別明細
          </button>
          <button
            type="button"
            onClick={() => setSub('charts')}
            className={`rounded px-2.5 py-1 font-medium transition-colors ${
              sub === 'charts' ? 'bg-sky-500/15 text-sky-300' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            推移グラフ
          </button>
        </div>
        <span className="text-[10px] text-gray-600">
          {sub === 'list' ? '期間内の日別データ' : 'Spend / CTR / CV / CPC の推移 (横スワイプ可)'}
        </span>
      </div>

      {sub === 'list' ? (
        <DailyTable rows={view.byDay} settings={settings} />
      ) : (
        <div className="grid grid-cols-2 gap-1.5 md:gap-2">
          <TrendChart title="Spend 推移"  sub="JPY" data={view.byDay} dataKey="spend" color={COLORS.spend}
                      valueFormatter={fmt.yen} axisFormatter={fmt.shortYen} />
          <TrendChart title="CTR 推移"    sub="%"   data={view.byDay} dataKey="ctr"   color={COLORS.ctr}
                      valueFormatter={v => fmt.pct(v)} />
          <TrendChart title="CV 推移"     sub="件"  data={view.byDay} dataKey="conv"  color={COLORS.conv}
                      valueFormatter={fmt.num} />
          <TrendChart title="CPC 推移"    sub="JPY" data={view.byDay} dataKey="cpc"   color={COLORS.cpc}
                      valueFormatter={fmt.yen} axisFormatter={fmt.shortYen} />
        </div>
      )}
    </div>
  );
}

interface EntityTabProps {
  entities: EntityAggregated[];
  dailyRows: CampaignRow[] | AdGroupRow[];
  loading: boolean;
  alerts: AlertItem[];
  dailyAlerts: AlertItem[];
  settings: ThresholdSettings;
}

function CampaignTabView({ entities, dailyRows, loading, alerts, dailyAlerts, settings }: EntityTabProps) {
  return (
    <EntityTabContainer
      kind="campaign"
      entities={entities}
      dailyRows={dailyRows}
      loading={loading}
      alerts={alerts}
      dailyAlerts={dailyAlerts}
      settings={settings}
    />
  );
}

function AdGroupTabView({ entities, dailyRows, loading, alerts, dailyAlerts, settings }: EntityTabProps) {
  return (
    <EntityTabContainer
      kind="adgroup"
      entities={entities}
      dailyRows={dailyRows}
      loading={loading}
      alerts={alerts}
      dailyAlerts={dailyAlerts}
      settings={settings}
    />
  );
}

interface AdTabProps {
  entities: AdAggregated[];
  dailyRows: AdRow[];
  loading: boolean;
  alerts: AlertItem[];
  dailyAlerts: AlertItem[];
  settings: ThresholdSettings;
}

function AdTabView({ entities, dailyRows, loading, alerts, dailyAlerts, settings }: AdTabProps) {
  return (
    <EntityTabContainer
      kind="ad"
      entities={entities}
      dailyRows={dailyRows}
      loading={loading}
      alerts={alerts}
      dailyAlerts={dailyAlerts}
      settings={settings}
    />
  );
}

/* ────────────────── Entity tab container (共通: viewMode + modal) ────────────────── */

interface EntityTabContainerProps {
  kind: DailyKind;
  entities: EntityAggregated[] | AdAggregated[];
  dailyRows: CampaignRow[] | AdGroupRow[] | AdRow[];
  loading: boolean;
  alerts: AlertItem[];
  dailyAlerts: AlertItem[];
  settings: ThresholdSettings;
}

function EntityTabContainer({
  kind, entities, dailyRows, loading, alerts, dailyAlerts, settings,
}: EntityTabContainerProps) {
  const [mode, setMode] = useState<ViewMode>('total');
  const [selected, setSelected] = useState<EntityAggregated | AdAggregated | null>(null);

  if (loading && entities.length === 0 && dailyRows.length === 0) return <SkeletonBlock />;
  if (entities.length === 0 && dailyRows.length === 0) return <EmptyState />;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <ViewToggle
          mode={mode}
          onChange={setMode}
          totalCount={entities.length}
          dailyCount={dailyRows.length}
        />
        <span className="text-[10px] text-gray-600">
          {mode === 'total' ? '期間合計のランキング' : '日別×エンティティの明細'}
        </span>
      </div>

      {mode === 'total' ? (
        kind === 'campaign' ? (
          <CampaignTable
            rows={entities as EntityAggregated[]}
            alerts={alerts}
            settings={settings}
            onSelect={setSelected}
          />
        ) : kind === 'adgroup' ? (
          <AdGroupTable
            rows={entities as EntityAggregated[]}
            alerts={alerts}
            settings={settings}
            onSelect={setSelected}
          />
        ) : (
          <AdTable
            rows={entities as AdAggregated[]}
            alerts={alerts}
            settings={settings}
            onSelect={setSelected}
          />
        )
      ) : (
        <DailyDetailTable
          kind={kind}
          rows={dailyRows}
          alerts={dailyAlerts}
          settings={settings}
          onSelectRow={(entityId) => {
            const found = (entities as Array<EntityAggregated | AdAggregated>).find(e => e.id === entityId);
            if (found) setSelected(found);
          }}
        />
      )}

      {selected && (
        <EntityDetailModal
          kind={kind}
          entity={selected}
          alerts={dailyAlerts}
          settings={settings}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

function AlertsTabView({ alerts, loading }: { alerts: AlertItem[]; loading: boolean }) {
  if (loading && alerts.length === 0) return <SkeletonBlock />;
  return <AlertsTable alerts={alerts} />;
}

/* ────────────────── Header ────────────────── */

interface HeaderProps {
  preset: DateRangePreset;
  custom: CustomRange;
  onRangeChange: (preset: DateRangePreset, custom: CustomRange) => void;
  onReload: () => void;
  loading: boolean;
  lastSyncedAt: Date | null;
  startDate: string;
  endDate: string;
}

function Header({
  preset, custom, onRangeChange, onReload, loading, lastSyncedAt,
  startDate, endDate,
}: HeaderProps) {
  return (
    <header className="flex flex-col gap-1.5 md:flex-row md:items-center md:justify-between">
      <div className="flex items-center gap-2">
        <div className="h-1.5 w-1.5 rounded-full bg-pink-500 shadow-[0_0_8px_2px_rgba(236,72,153,0.6)]" />
        <div className="leading-tight">
          <h1 className="text-[11px] font-bold tracking-tight text-gray-100 md:text-xs">
            JOB PORT <span className="font-normal text-gray-500">/ Ads</span>
          </h1>
          <p className="text-[9px] text-gray-500 md:text-[10px]">
            {startDate} 〜 {endDate}
            {lastSyncedAt && (
              <span className="ml-1.5 text-gray-600">
                · {lastSyncedAt.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <DateRangeFilter preset={preset} custom={custom} onChange={onRangeChange} />
        <button
          type="button"
          onClick={onReload}
          disabled={loading}
          className="shrink-0 rounded-md border border-gray-800 bg-[#13151f] px-2 py-0.5 text-[10px] font-medium text-gray-300 transition hover:border-emerald-500/40 hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? '同期中…' : '↻ 同期'}
        </button>
      </div>
    </header>
  );
}

/* ────────────────── status & states ────────────────── */

interface ErrorBannerProps { message: string; onRetry: () => void; className?: string; }

function ErrorBanner({ message, onRetry, className }: ErrorBannerProps) {
  return (
    <div className={`flex items-center gap-2 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-200 ${className ?? ''}`}>
      <span aria-hidden>⚠</span>
      <div className="flex-1">
        <div className="font-semibold">読み込み失敗</div>
        <div className="text-[10px] text-rose-300/80">{message}</div>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="rounded border border-rose-400/40 bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-200 transition hover:bg-rose-500/20"
      >
        再試行
      </button>
    </div>
  );
}

function SkeletonBlock() {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-1.5 lg:grid-cols-8">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-[56px] animate-pulse rounded-lg border border-gray-800/60 bg-[#13151f] md:h-[68px]" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5 md:gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[180px] animate-pulse rounded-lg border border-gray-800/60 bg-[#13151f] md:h-[200px]" />
        ))}
      </div>
      <div className="h-[200px] animate-pulse rounded-lg border border-gray-800/60 bg-[#13151f]" />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="glass-panel p-6 text-center text-[11px] text-gray-400">
      この期間のデータがありません。GAS の dailyJob / testTikTokFetch7Days を実行するか、期間を広げてください。
    </div>
  );
}
