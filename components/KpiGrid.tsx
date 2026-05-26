import { KpiCard } from './KpiCard';
import { fmt } from '@/lib/format';
import { deltaPct } from '@/lib/aggregate';
import type { DailyAggregated, KpiTotals, ThresholdSettings } from '@/lib/types';

interface KpiGridProps {
  totals: KpiTotals;
  latest: DailyAggregated | null;
  prev: DailyAggregated | null;
  settings: ThresholdSettings;
}

export function KpiGrid({ totals, latest, prev, settings }: KpiGridProps) {
  const d = (k: keyof DailyAggregated): number | null => {
    if (!latest || !prev) return null;
    return deltaPct(Number(latest[k]), Number(prev[k]));
  };

  const ctrAccent = totals.ctr >= settings.ctrMin ? 'green' : 'red';
  const cplAccent = totals.cpl === 0 || totals.cpl <= settings.cplMax ? 'green' : 'red';

  return (
    <div className="grid grid-cols-4 gap-1.5 lg:grid-cols-8">
      <KpiCard accent="purple" label="Spend"        value={fmt.yen(totals.spend)}        sub="期間合計"             delta={d('spend')}       direction="neutral" />
      <KpiCard accent="cyan"   label="Impressions"  value={fmt.shortNum(totals.impressions)} sub={fmt.num(totals.impressions)} delta={d('impressions')} direction="neutral" />
      <KpiCard accent="blue"   label="Clicks"       value={fmt.num(totals.clicks)}       delta={d('clicks')}       direction="up_good" />
      <KpiCard accent={ctrAccent} label="CTR"       value={fmt.pct(totals.ctr)}          sub={`下限 ${fmt.pct(settings.ctrMin)}`} delta={d('ctr')} direction="up_good" />
      <KpiCard accent="orange" label="CPC"          value={fmt.yen(totals.cpc)}          sub={`上限 ${fmt.yen(settings.cpcMax)}`} delta={d('cpc')} direction="down_good" />
      <KpiCard accent="pink"   label="CPM"          value={fmt.yen(totals.cpm)}          delta={d('cpm')}          direction="down_good" />
      <KpiCard accent="lime"   label="Conversions"  value={fmt.num(totals.conversions)}  sub="期間合計"             delta={d('conv')}        direction="up_good" />
      <KpiCard accent={cplAccent} label="CPL"       value={totals.cpl > 0 ? fmt.yen(totals.cpl) : '—'} sub={`上限 ${fmt.yen(settings.cplMax)}`} delta={d('cpl')} direction="down_good" />
    </div>
  );
}
