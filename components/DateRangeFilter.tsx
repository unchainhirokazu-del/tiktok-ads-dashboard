'use client';

import { useState } from 'react';
import { RANGE_PRESETS } from '@/lib/date-range';
import type { CustomRange, DateRangePreset } from '@/lib/types';

interface DateRangeFilterProps {
  preset: DateRangePreset;
  custom: CustomRange;
  onChange: (preset: DateRangePreset, custom: CustomRange) => void;
}

export function DateRangeFilter({ preset, custom, onChange }: DateRangeFilterProps) {
  const [open, setOpen] = useState(preset === 'custom');

  function handlePresetClick(p: DateRangePreset) {
    if (p === 'custom') {
      setOpen(true);
      onChange(p, custom);
    } else {
      setOpen(false);
      onChange(p, custom);
    }
  }

  function handleCustomChange(key: keyof CustomRange, v: string) {
    const next: CustomRange = { ...custom, [key]: v };
    onChange('custom', next);
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="-mx-2 overflow-x-auto px-2 [&::-webkit-scrollbar]:hidden">
        <div className="inline-flex gap-0.5 rounded-md border border-gray-800 bg-[#13151f] p-0.5">
          {RANGE_PRESETS.map(p => {
            const isActive = preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePresetClick(p.id)}
                className={[
                  'shrink-0 rounded px-2 py-0.5 text-[10px] font-medium transition-colors',
                  isActive
                    ? 'bg-sky-500/15 text-sky-300'
                    : 'text-gray-400 hover:text-gray-200',
                ].join(' ')}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>
      {(open || preset === 'custom') && (
        <div className="flex items-center gap-1 rounded-md border border-gray-800 bg-[#13151f] px-1.5 py-0.5 text-[10px]">
          <input
            type="date"
            value={custom.start}
            onChange={e => handleCustomChange('start', e.target.value)}
            className="bg-transparent text-gray-200 outline-none"
          />
          <span className="text-gray-600">〜</span>
          <input
            type="date"
            value={custom.end}
            onChange={e => handleCustomChange('end', e.target.value)}
            className="bg-transparent text-gray-200 outline-none"
          />
        </div>
      )}
    </div>
  );
}
