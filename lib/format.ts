/** UI 表示用のフォーマッタ。SSR-safe (Intl は使うが locale 固定) */
export const fmt = {
  yen: (n: number): string => {
    const v = Number.isFinite(n) ? Math.round(n) : 0;
    return '¥' + v.toLocaleString('en-US');
  },
  num: (n: number): string => {
    const v = Number.isFinite(n) ? Math.round(n) : 0;
    return v.toLocaleString('en-US');
  },
  pct: (n: number, digits = 2): string => {
    const v = Number.isFinite(n) ? n : 0;
    return v.toFixed(digits) + '%';
  },
  /** 軸ラベル用の短縮表示: 1,234,567 → "1.2M" */
  shortNum: (n: number): string => {
    const v = Number.isFinite(n) ? n : 0;
    if (Math.abs(v) >= 1_000_000) return (v / 1_000_000).toFixed(1) + 'M';
    if (Math.abs(v) >= 1_000)     return (v / 1_000).toFixed(1) + 'K';
    return String(Math.round(v));
  },
  shortYen: (n: number): string => {
    const v = Number.isFinite(n) ? n : 0;
    if (Math.abs(v) >= 1_000_000) return '¥' + (v / 1_000_000).toFixed(1) + 'M';
    if (Math.abs(v) >= 1_000)     return '¥' + (v / 1_000).toFixed(1) + 'K';
    return '¥' + Math.round(v);
  },
  /** 'YYYY-MM-DD' を 'M/D' に */
  mmdd: (ymd: string): string => {
    if (!ymd || ymd.length < 10) return ymd;
    const m = Number(ymd.slice(5, 7));
    const d = Number(ymd.slice(8, 10));
    return `${m}/${d}`;
  },
};
