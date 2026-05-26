import { fmt } from '@/lib/format';
import type { AlertItem, EntityAggregated, ThresholdSettings } from '@/lib/types';

interface CampaignTableProps {
  rows: EntityAggregated[];
  alerts: AlertItem[];
  settings: ThresholdSettings;
  /** 行クリックで詳細モーダル */
  onSelect?: (entity: EntityAggregated) => void;
}

export function CampaignTable({ rows, alerts, settings, onSelect }: CampaignTableProps) {
  // id 別アラート数集計
  const alertCountById = new Map<string, number>();
  for (const a of alerts) {
    if (a.scope !== 'campaign') continue;
    const cur = alertCountById.get(a.id.split(':')[1] ?? '') ?? 0;
    alertCountById.set(a.id.split(':')[1] ?? '', cur + 1);
  }
  const sorted = [...rows].sort((a, b) => b.spend - a.spend);

  return (
    <div className="glass-panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-gray-800/80 px-3 py-1.5">
        <div className="text-[11px] font-semibold text-gray-200">キャンペーン別</div>
        <div className="text-[9px] text-gray-500">{sorted.length} 件</div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] table-fixed text-[11px] leading-tight">
          <thead className="bg-white/[0.02]">
            <tr className="text-left text-[9px] uppercase tracking-wider text-gray-500">
              <th style={{ width: 180 }} className="px-2 py-1 font-semibold">Campaign</th>
              <th style={{ width: 88  }} className="px-2 py-1 text-right font-semibold">Spend</th>
              <th style={{ width: 72  }} className="px-2 py-1 text-right font-semibold">Imp</th>
              <th style={{ width: 64  }} className="px-2 py-1 text-right font-semibold">Clicks</th>
              <th style={{ width: 56  }} className="px-2 py-1 text-right font-semibold">CTR</th>
              <th style={{ width: 56  }} className="px-2 py-1 text-right font-semibold">CPC</th>
              <th style={{ width: 56  }} className="px-2 py-1 text-right font-semibold">CPM</th>
              <th style={{ width: 48  }} className="px-2 py-1 text-right font-semibold">CV</th>
              <th style={{ width: 72  }} className="px-2 py-1 text-right font-semibold">CPL</th>
              <th aria-hidden />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/60">
            {sorted.length === 0 && (
              <tr><td colSpan={10} className="px-3 py-6 text-center text-[10px] text-gray-500">データがありません</td></tr>
            )}
            {sorted.map(r => {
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
                  <td className="overflow-hidden px-2 py-0.5 text-gray-200" title={`${r.name} (${r.id})`}>
                    <div className="flex items-center gap-1">
                      <span className="truncate whitespace-nowrap">{r.name}</span>
                      {cnt > 0 && (
                        <span className="shrink-0 rounded bg-rose-500/15 px-1 text-[9px] font-bold text-rose-300">⚠{cnt}</span>
                      )}
                    </div>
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
