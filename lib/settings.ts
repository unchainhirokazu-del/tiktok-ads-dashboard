/**
 * settings.ts - 閾値設定の永続化
 *
 * - フェーズ1: localStorage 永続化
 * - フェーズ2: GAS Script Properties 保存 (差し替え可能な SettingsStorage interface)
 */
import type { ThresholdSettings } from './types';

const STORAGE_KEY = 'tt_ads_thresholds_v1';

export const DEFAULT_SETTINGS: ThresholdSettings = {
  cplMax: 1500,
  ctrMin: 1.0,
  cpcMax: 100,
  cvZeroSpendMin: 3000,
  spendSurgeRate: 50,
  cplWorsenRate: 30,
};

export const SETTING_META: Array<{
  key: keyof ThresholdSettings;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  help: string;
}> = [
  { key: 'cplMax',         label: 'CPL 上限',           unit: '¥', min: 0,    max: 100000, step: 100, help: 'CPL がこの値を超えたら検知' },
  { key: 'ctrMin',         label: 'CTR 下限',           unit: '%', min: 0,    max: 20,     step: 0.1, help: 'CTR がこの値を下回ったら検知' },
  { key: 'cpcMax',         label: 'CPC 上限',           unit: '¥', min: 0,    max: 10000,  step: 10,  help: 'CPC がこの値を超えたら検知' },
  { key: 'cvZeroSpendMin', label: 'CV ゼロ判定 Spend',  unit: '¥', min: 0,    max: 100000, step: 500, help: 'この消化額以上で CV=0 なら検知' },
  { key: 'spendSurgeRate', label: 'Spend 急増率',       unit: '%', min: 0,    max: 1000,   step: 10,  help: '前日比でこの率以上に急増したら検知' },
  { key: 'cplWorsenRate',  label: 'CPL 悪化率',         unit: '%', min: 0,    max: 1000,   step: 10,  help: 'CPL が前日比でこの率以上悪化したら検知' },
];

/* ──────────── localStorage 直接アクセス ──────────── */

export function loadSettings(): ThresholdSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_SETTINGS;
    return mergeSettings(parsed as Partial<ThresholdSettings>);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: ThresholdSettings): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function resetSettings(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY);
}

/* ──────────── Backend 抽象 (将来 GAS 置換用) ──────────── */

export interface SettingsBackend {
  load(): Promise<ThresholdSettings>;
  save(s: ThresholdSettings): Promise<void>;
  reset(): Promise<void>;
}

export const localStorageBackend: SettingsBackend = {
  async load() { return loadSettings(); },
  async save(s) { saveSettings(s); },
  async reset() { resetSettings(); },
};

/* ──────────── helpers ──────────── */

function mergeSettings(input: Partial<ThresholdSettings>): ThresholdSettings {
  return {
    cplMax        : numOr(input.cplMax,        DEFAULT_SETTINGS.cplMax),
    ctrMin        : numOr(input.ctrMin,        DEFAULT_SETTINGS.ctrMin),
    cpcMax        : numOr(input.cpcMax,        DEFAULT_SETTINGS.cpcMax),
    cvZeroSpendMin: numOr(input.cvZeroSpendMin,DEFAULT_SETTINGS.cvZeroSpendMin),
    spendSurgeRate: numOr(input.spendSurgeRate,DEFAULT_SETTINGS.spendSurgeRate),
    cplWorsenRate : numOr(input.cplWorsenRate, DEFAULT_SETTINGS.cplWorsenRate),
  };
}

function numOr(v: unknown, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}
