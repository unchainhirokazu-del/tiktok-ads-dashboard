'use client';

export type ViewMode = 'total' | 'daily';

interface ViewToggleProps {
  mode: ViewMode;
  onChange: (m: ViewMode) => void;
  /** 各モードの行数表示 (任意) */
  totalCount?: number;
  dailyCount?: number;
}

export function ViewToggle({ mode, onChange, totalCount, dailyCount }: ViewToggleProps) {
  return (
    <div className="inline-flex gap-0.5 rounded-md border border-gray-800 bg-[#13151f] p-0.5 text-[10px]">
      <Button active={mode === 'total'} onClick={() => onChange('total')}>
        合計{totalCount != null && <span className="ml-1 opacity-60">{totalCount}</span>}
      </Button>
      <Button active={mode === 'daily'} onClick={() => onChange('daily')}>
        日別{dailyCount != null && <span className="ml-1 opacity-60">{dailyCount}</span>}
      </Button>
    </div>
  );
}

function Button({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'rounded px-2 py-0.5 font-medium transition-colors',
        active
          ? 'bg-sky-500/15 text-sky-300'
          : 'text-gray-400 hover:text-gray-200',
      ].join(' ')}
    >
      {children}
    </button>
  );
}
