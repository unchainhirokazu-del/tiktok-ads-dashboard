'use client';

export type TabId = 'daily' | 'campaign' | 'adgroup' | 'ad' | 'alerts' | 'settings';

interface TabDef {
  id: TabId;
  label: string;
  /** 右肩バッジ (アラート件数等) */
  badge?: number;
}

interface TabsProps {
  active: TabId;
  onChange: (id: TabId) => void;
  alertCount?: number;
}

const TABS_BASE: Omit<TabDef, 'badge'>[] = [
  { id: 'daily',    label: 'Daily'    },
  { id: 'campaign', label: 'Campaign' },
  { id: 'adgroup',  label: 'AdGroup'  },
  { id: 'ad',       label: 'Ad'       },
  { id: 'alerts',   label: 'Alerts'   },
  { id: 'settings', label: 'Settings' },
];

export function Tabs({ active, onChange, alertCount = 0 }: TabsProps) {
  const tabs: TabDef[] = TABS_BASE.map(t =>
    t.id === 'alerts' && alertCount > 0 ? { ...t, badge: alertCount } : t
  );

  return (
    <div className="-mx-2 overflow-x-auto px-2 [&::-webkit-scrollbar]:hidden">
      <div className="inline-flex gap-0.5 rounded-md border border-gray-800 bg-[#13151f] p-0.5 text-[11px]">
        {tabs.map(t => {
          const isActive = active === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange(t.id)}
              className={[
                'flex shrink-0 items-center gap-1 rounded px-2 py-1 font-medium transition-colors',
                isActive
                  ? 'bg-sky-500/15 text-sky-300'
                  : 'text-gray-400 hover:text-gray-200',
              ].join(' ')}
            >
              {t.label}
              {t.badge != null && (
                <span className="rounded-full bg-rose-500/20 px-1 text-[9px] font-bold text-rose-300">
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
