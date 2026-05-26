import type { AlertItem, Severity } from '@/lib/types';

interface AlertsTableProps {
  alerts: AlertItem[];
}

const SEV_LABEL: Record<Severity, string> = {
  critical: 'critical',
  warning : 'warning',
  info    : 'info',
};

const SEV_STYLE: Record<Severity, { row: string; chip: string }> = {
  critical: { row: 'bg-rose-500/[0.03]',   chip: 'bg-rose-500/15 text-rose-300 border border-rose-500/30'   },
  warning : { row: 'bg-amber-500/[0.03]',  chip: 'bg-amber-500/15 text-amber-300 border border-amber-500/30' },
  info    : { row: 'bg-sky-500/[0.03]',    chip: 'bg-sky-500/15 text-sky-300 border border-sky-500/30'      },
};

const SCOPE_LABEL: Record<AlertItem['scope'], string> = {
  daily   : 'Daily',
  campaign: 'Campaign',
  adgroup : 'AdGroup',
  ad      : 'Ad',
};

export function AlertsTable({ alerts }: AlertsTableProps) {
  return (
    <div className="glass-panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-gray-800/80 px-3 py-1.5">
        <div className="text-[11px] font-semibold text-gray-200">アラート一覧</div>
        <div className="text-[9px] text-gray-500">{alerts.length} 件</div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px] table-fixed text-[11px] leading-tight">
          <thead className="bg-white/[0.02]">
            <tr className="text-left text-[9px] uppercase tracking-wider text-gray-500">
              <th style={{ width: 64  }} className="px-2 py-1 font-semibold">Severity</th>
              <th style={{ width: 110 }} className="px-2 py-1 font-semibold">Type</th>
              <th style={{ width: 56  }} className="px-2 py-1 font-semibold">Scope</th>
              <th style={{ width: 150 }} className="px-2 py-1 font-semibold">Target</th>
              <th className="px-2 py-1 font-semibold">Message</th>
              <th style={{ width: 64  }} className="px-2 py-1 text-right font-semibold">Value</th>
              <th style={{ width: 64  }} className="px-2 py-1 text-right font-semibold">Threshold</th>
              <th style={{ width: 80  }} className="px-2 py-1 font-semibold">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/60">
            {alerts.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-[10px] text-gray-500">
                  ✓ 現在検知されているアラートはありません
                </td>
              </tr>
            )}
            {alerts.map(a => {
              const s = SEV_STYLE[a.severity];
              return (
                <tr key={a.id} className={`transition-colors hover:bg-white/[0.02] ${s.row}`}>
                  <td className="px-2 py-0.5">
                    <span className={`inline-flex items-center rounded px-1 py-0.5 text-[9px] font-semibold ${s.chip}`}>
                      {SEV_LABEL[a.severity]}
                    </span>
                  </td>
                  <td className="num truncate whitespace-nowrap px-2 py-0.5 text-[10px] text-gray-300" title={a.type}>{a.type}</td>
                  <td className="truncate whitespace-nowrap px-2 py-0.5 text-gray-400">{SCOPE_LABEL[a.scope]}</td>
                  <td className="truncate whitespace-nowrap px-2 py-0.5 text-gray-200" title={a.targetName}>{a.targetName}</td>
                  <td className="truncate whitespace-nowrap px-2 py-0.5 text-gray-300" title={a.message}>{a.message}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-200">{a.value.toLocaleString()}</td>
                  <td className="num px-2 py-0.5 text-right tabular-nums text-gray-500">{a.threshold.toLocaleString()}</td>
                  <td className="num truncate whitespace-nowrap px-2 py-0.5 tabular-nums text-gray-500">{a.date}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
