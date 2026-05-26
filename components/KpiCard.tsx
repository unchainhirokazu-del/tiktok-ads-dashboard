/**
 * KpiCard - 単一指標カード (compact 版)
 */
import type { ReactNode } from 'react';

const ACCENT_MAP = {
  green : { bar: 'from-emerald-400', text: 'text-emerald-300' },
  blue  : { bar: 'from-sky-400',     text: 'text-sky-300'     },
  orange: { bar: 'from-amber-400',   text: 'text-amber-300'   },
  red   : { bar: 'from-rose-400',    text: 'text-rose-300'    },
  pink  : { bar: 'from-pink-400',    text: 'text-pink-300'    },
  purple: { bar: 'from-violet-400',  text: 'text-violet-300'  },
  cyan  : { bar: 'from-cyan-400',    text: 'text-cyan-300'    },
  lime  : { bar: 'from-lime-400',    text: 'text-lime-300'    },
} as const;

export type Accent    = keyof typeof ACCENT_MAP;
export type Direction = 'up_good' | 'down_good' | 'neutral';

interface KpiCardProps {
  label: string;
  value: string;
  sub?: string;
  delta?: number | null;
  direction?: Direction;
  accent?: Accent;
  icon?: ReactNode;
}

export function KpiCard({
  label, value, sub, delta = null, direction = 'neutral', accent = 'blue', icon,
}: KpiCardProps) {
  const a = ACCENT_MAP[accent];
  const deltaCls = (() => {
    if (delta == null || direction === 'neutral') return 'text-gray-500';
    if (direction === 'up_good')   return delta >= 0 ? 'text-emerald-400' : 'text-rose-400';
    return delta >= 0 ? 'text-rose-400' : 'text-emerald-400';
  })();
  const deltaText = delta == null
    ? '—'
    : `${delta >= 0 ? '↑' : '↓'} ${Math.abs(delta).toFixed(1)}%`;

  return (
    <div className="group relative overflow-hidden rounded-lg border border-gray-800/80 bg-[#13151f] p-1.5 transition-colors hover:border-gray-700 md:p-2">
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${a.bar} to-transparent`} />
      <div className="flex items-center justify-between">
        <div className="text-[8px] uppercase tracking-[0.08em] text-gray-500 md:text-[9px]">{label}</div>
        {icon && <div className="text-gray-600 group-hover:text-gray-400">{icon}</div>}
      </div>
      <div className={`num mt-0.5 text-[13px] font-bold leading-tight tracking-tight md:mt-1 md:text-base ${a.text}`}>
        {value}
      </div>
      <div className="mt-0.5 flex items-baseline justify-between gap-1 text-[9px] md:mt-1 md:text-[10px]">
        <span className="truncate text-gray-500">{sub ?? ' '}</span>
        <span className={`num shrink-0 ${deltaCls}`}>{deltaText}</span>
      </div>
    </div>
  );
}
