'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_SETTINGS, SETTING_META } from '@/lib/settings';
import type { ThresholdSettings } from '@/lib/types';

interface SettingsPanelProps {
  current: ThresholdSettings;
  onSave: (s: ThresholdSettings) => void;
  onReset: () => void;
}

export function SettingsPanel({ current, onSave, onReset }: SettingsPanelProps) {
  const [draft, setDraft] = useState<ThresholdSettings>(current);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  useEffect(() => { setDraft(current); }, [current]);

  function update<K extends keyof ThresholdSettings>(key: K, value: ThresholdSettings[K]) {
    setDraft(d => ({ ...d, [key]: value }));
  }

  function handleSave() {
    onSave(draft);
    setSavedAt(new Date());
  }

  function handleReset() {
    setDraft(DEFAULT_SETTINGS);
    onReset();
    setSavedAt(new Date());
  }

  const dirty = JSON.stringify(draft) !== JSON.stringify(current);

  return (
    <div className="glass-panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold text-gray-200">アラート閾値</div>
          <div className="text-[10px] text-gray-500">
            ブラウザ (localStorage) に保存。広告運用者ごとに調整可。
          </div>
        </div>
        {savedAt && (
          <div className="text-[10px] text-emerald-400">
            保存済み {savedAt.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SETTING_META.map(meta => {
          const id = `s-${meta.key}`;
          return (
            <div key={meta.key} className="rounded-lg border border-gray-800 bg-[#0f1119] p-3">
              <label htmlFor={id} className="block text-[10px] uppercase tracking-wider text-gray-500">
                {meta.label}
              </label>
              <div className="mt-1 flex items-baseline gap-1.5">
                <input
                  id={id}
                  type="number"
                  inputMode="decimal"
                  min={meta.min}
                  max={meta.max}
                  step={meta.step}
                  value={draft[meta.key]}
                  onChange={e => update(meta.key, Number(e.target.value) as never)}
                  className="num w-full bg-transparent text-lg font-bold text-gray-100 outline-none"
                />
                <span className="text-xs text-gray-500">{meta.unit}</span>
              </div>
              <div className="mt-1 text-[10px] text-gray-600">{meta.help}</div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={handleReset}
          className="rounded-md border border-gray-800 bg-[#13151f] px-3 py-1.5 text-xs font-medium text-gray-400 transition hover:border-gray-600 hover:text-gray-200"
        >
          初期値に戻す
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={!dirty}
          className="rounded-md bg-emerald-500/90 px-4 py-1.5 text-xs font-semibold text-black transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          設定を保存
        </button>
      </div>
    </div>
  );
}
