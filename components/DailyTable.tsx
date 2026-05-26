import { fmt } from '@/lib/format';
import type { DailyAggregated, ThresholdSettings } from '@/lib/types';

interface DailyTableProps {
  rows: DailyAggregated[];
  settings: ThresholdSettings;
}

export function DailyTable({ rows, settings }: DailyTableProps) {
  const sorted = [...rows].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <div className="glass-panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-gray-800/80 px-3 py-1.5">
        <div className="text-[11px] font-semibold text-gray-200">日次データ</div>
        <div className="text-[9px] text-gray-500">{sorted.length} rows</div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] table-fixed text-[11px] leading-tight">
          <thead className="bg-white/[0.02]">
            <tr className="text-left text-[9px] uppercase tracking-wider text-gray-500">
              <th style={{ width: 92  }} className="px-2 py-1 font-semibold">Date</th>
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
              <tr><td colSpan={10} className="px-3 py-5 text-center text-[10px] text-gray-500">データがありません</td></tr>
            )}
            {sorted.map((r, i) => {
              const isLatest = i === 0;
              const cplCls = r.cpl === 0 ? 'text-gray-500'
                : r.cpl <= settings.cplMax * 0.6 ? 'text-emerald-400'
                : r.cpl <= settings.cplMax       ? 'text-amber-400'
                : 'text-rose-400';
              const ctrCls = r.ctr === 0 ? 'text-gray-500'
                : r.ctr >= settings.ctrMin * 1.3 ? 'text-emerald-400'
                : r.ctr >= settings.ctrMin       ? 'text-amber-400'
                : 'text-rose-400';
              return (
                <tr
                  key={r.date}
                  className={`group transition-colors hover:bg-white/[0.02] ${isLatest ? 'bg-emerald-500/[0.04]' : ''}`}
                >
                  <td className="px-2 py-0.5 tabular-nums text-gray-300">
                    <div className="flex items-center gap-1">
                      <span className="whitespace-nowrap">{r.date}</span>
                      {isLatest && (
                        <span className="rounded bg-emerald-500/15 px-1 text-[8px] font-bold uppercase tracking-wide text-emerald-300">
                          ⊕
                        </span>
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
