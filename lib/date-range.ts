/**
 * date-range.ts - 期間プリセット & フィルタ
 */
import type { CustomRange, DateRange, DateRangePreset } from './types';

const MS_PER_DAY = 86_400_000;

export const RANGE_PRESETS: { id: DateRangePreset; label: string }[] = [
  { id: 'today',      label: '今日'   },
  { id: 'yesterday',  label: '昨日'   },
  { id: '7d',         label: '7日'    },
  { id: '14d',        label: '14日'   },
  { id: '30d',        label: '30日'   },
  { id: 'this_month', label: '今月'   },
  { id: 'last_month', label: '先月'   },
  { id: 'custom',     label: 'カスタム' },
];

export function buildDateRange(preset: DateRangePreset, custom?: CustomRange): DateRange {
  const now = startOfLocalDay(new Date());
  switch (preset) {
    case 'today': {
      const s = ymd(now);
      return { preset, startDate: s, endDate: s, apiDays: 1 };
    }
    case 'yesterday': {
      const y = addDays(now, -1);
      const s = ymd(y);
      return { preset, startDate: s, endDate: s, apiDays: 2 };
    }
    case '7d': {
      const s = addDays(now, -6);
      return { preset, startDate: ymd(s), endDate: ymd(now), apiDays: 7 };
    }
    case '14d': {
      const s = addDays(now, -13);
      return { preset, startDate: ymd(s), endDate: ymd(now), apiDays: 14 };
    }
    case '30d': {
      const s = addDays(now, -29);
      return { preset, startDate: ymd(s), endDate: ymd(now), apiDays: 30 };
    }
    case 'this_month': {
      const s = new Date(now.getFullYear(), now.getMonth(), 1);
      const apiDays = Math.max(1, Math.min(365, daysBetween(s, now) + 2));
      return { preset, startDate: ymd(s), endDate: ymd(now), apiDays };
    }
    case 'last_month': {
      const s = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const e = new Date(now.getFullYear(), now.getMonth(), 0);
      const apiDays = Math.max(1, Math.min(365, daysBetween(s, now) + 2));
      return { preset, startDate: ymd(s), endDate: ymd(e), apiDays };
    }
    case 'custom': {
      const start = custom?.start && isValidYmd(custom.start) ? custom.start : ymd(addDays(now, -6));
      const end   = custom?.end   && isValidYmd(custom.end)   ? custom.end   : ymd(now);
      const sDate = new Date(start + 'T00:00:00');
      const apiDays = Math.max(1, Math.min(365, daysBetween(sDate, now) + 2));
      return { preset, startDate: start, endDate: end, apiDays };
    }
  }
}

/** 行配列を range 内に絞る (start <= date <= end) */
export function filterByDateRange<T extends { date: string }>(rows: T[], range: DateRange): T[] {
  return rows.filter(r => r.date >= range.startDate && r.date <= range.endDate);
}

/* ──────────── helpers ──────────── */

function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function daysBetween(a: Date, b: Date): number {
  return Math.floor((b.getTime() - a.getTime()) / MS_PER_DAY);
}

function isValidYmd(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}
