import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Power, Save, Sliders, Sparkles, Trash2 } from 'lucide-react';
import { EffectInstance, Track, VocalPreset } from '../types/studio';
import { EFFECT_CATALOG } from '../audio/effectsFactory';
import { VOCAL_PRESETS } from '../utils/musicTheory';

interface EffectsAndPresetsViewProps {
  track: Track;
  customPresets: VocalPreset[];
  onUpdateTrack: (trackId: string, patch: Partial<Track>) => void;
  onApplyVocalPreset: (trackId: string, preset: VocalPreset) => void;
  onSaveCustomPreset: (name: string, track: Track) => void;
}

const PARAM_RANGES: Record<string, { min: number; max: number; step: number; unit?: string }> = {
  frequency: { min: 20, max: 16000, step: 10, unit: 'Hz' },
  q: { min: 0.2, max: 10, step: 0.1 },
  low: { min: -12, max: 12, step: 0.5, unit: 'dB' },
  mid: { min: -12, max: 12, step: 0.5, unit: 'dB' },
  high: { min: -12, max: 12, step: 0.5, unit: 'dB' },
  freq1: { min: 60, max: 1200, step: 10, unit: 'Hz' },
  gain1: { min: -12, max: 12, step: 0.5, unit: 'dB' },
  freq2: { min: 800, max: 8000, step: 50, unit: 'Hz' },
  gain2: { min: -12, max: 12, step: 0.5, unit: 'dB' },
  q2: { min: 0.3, max: 6, step: 0.1 },
  thresholdDb: { min: -80, max: 0, step: 1, unit: 'dB' },
  attackMs: { min: 1, max: 50, step: 1, unit: 'ms' },
  releaseMs: { min: 10, max: 400, step: 5, unit: 'ms' },
  reduction: { min: -15, max: 0, step: 0.5, unit: 'dB' },
  threshold: { min: -50, max: 0, step: 1, unit: 'dB' },
  ratio: { min: 1, max: 20, step: 0.5, unit: ':1' },
  attack: { min: 0.001, max: 0.1, step: 0.002, unit: 's' },
  release: { min: 0.02, max: 0.6, step: 0.02, unit: 's' },
  decay: { min: 0.2, max: 5.0, step: 0.1, unit: 's' },
  mix: { min: 0, max: 1, step: 0.02 },
  damping: { min: 0.05, max: 0.9, step: 0.05 },
  time: { min: 0.03, max: 1.2, step: 0.01, unit: 's' },
  feedback: { min: 0, max: 0.85, step: 0.02 },
  tone: { min: 500, max: 9000, step: 100, unit: 'Hz' },
  rate: { min: 0.1, max: 8, step: 0.1, unit: 'Hz' },
  depth: { min: 0.0005, max: 0.01, step: 0.0005 },
  baseFreq: { min: 200, max: 3000, step: 50, unit: 'Hz' },
  drive: { min: 0.05, max: 1, step: 0.02 },
  spreadMs: { min: 5, max: 40, step: 1, unit: 'ms' },
  width: { min: 0, max: 2, step: 0.05 },
  shift: { min: -12, max: 12, step: 0.5, unit: 'st' },
};

export const EffectsAndPresetsView: React.FC<EffectsAndPresetsViewProps> = ({
  track,
  customPresets,
  onUpdateTrack,
  onApplyVocalPreset,
  onSaveCustomPreset,
}) => {
  const [newPresetName, setNewPresetName] = useState('');

  const addEffect = (catalogIdx: number) => {
    const item = EFFECT_CATALOG[catalogIdx];
    if (!item) return;
    const instance: EffectInstance = {
      id: `fx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: item.type,
      name: item.name,
      enabled: true,
      params: { ...item.defaultParams },
    };
    onUpdateTrack(track.id, { effects: [...track.effects, instance] });
  };

  const toggleEffect = (fxId: string) => {
    onUpdateTrack(track.id, {
      effects: track.effects.map((e) => (e.id === fxId ? { ...e, enabled: !e.enabled } : e)),
    });
  };

  const removeEffect = (fxId: string) => {
    onUpdateTrack(track.id, {
      effects: track.effects.filter((e) => e.id !== fxId),
    });
  };

  const moveEffect = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= track.effects.length) return;
    const copy = [...track.effects];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    onUpdateTrack(track.id, { effects: copy });
  };

  const updateParam = (fxId: string, key: string, value: number) => {
    onUpdateTrack(track.id, {
      effects: track.effects.map((e) =>
        e.id === fxId ? { ...e, params: { ...e.params, [key]: value } } : e
      ),
    });
  };

  const allPresets = [...VOCAL_PRESETS, ...customPresets];

  return (
    <div className="h-full overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left: Vocal Preset Library */}
      <div className="lg:col-span-4 bg-[#11141c] border border-[#23293a] rounded-xl p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-violet-400" />
          <h2 className="text-sm font-bold text-white">Vocal Presets Library</h2>
        </div>

        {/* Save current chain as preset */}
        <div className="flex gap-1.5">
          <input
            type="text"
            placeholder="Save current chain as..."
            value={newPresetName}
            onChange={(e) => setNewPresetName(e.target.value)}
            className="flex-1 bg-[#090b10] border border-[#283045] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500"
          />
          <button
            onClick={() => {
              if (!newPresetName.trim()) return;
              onSaveCustomPreset(newPresetName.trim(), track);
              setNewPresetName('');
            }}
            className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-xs font-semibold flex items-center gap-1"
          >
            <Save className="w-3.5 h-3.5" /> Save
          </button>
        </div>

        <div className="space-y-2 overflow-y-auto max-h-[520px] pr-1">
          {allPresets.map((preset) => (
            <div
              key={preset.id}
              className="bg-[#151a26] border border-[#262d40] hover:border-cyan-500/40 rounded-lg p-3 transition"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-white">{preset.name}</div>
                  <div className="text-[10px] text-cyan-400">{preset.category}</div>
                </div>
                <button
                  onClick={() => onApplyVocalPreset(track.id, preset)}
                  className="px-2.5 py-1 rounded bg-cyan-500 text-slate-950 text-[11px] font-bold hover:bg-cyan-400"
                >
                  Apply
                </button>
              </div>
              <p className="text-[11px] text-slate-400 mt-1.5">{preset.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Track Effects Rack */}
      <div className="lg:col-span-8 bg-[#11141c] border border-[#23293a] rounded-xl p-4 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-white">
              Effects Rack — <span className="text-cyan-300">{track.name}</span>
            </h2>
          </div>

          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value !== '') {
                addEffect(Number(e.target.value));
                e.target.value = '';
              }
            }}
            className="bg-[#090b10] border border-cyan-500/40 rounded-lg px-3 py-1.5 text-xs text-cyan-300 font-semibold focus:outline-none"
          >
            <option value="" disabled>
              + Add Audio Effect...
            </option>
            {EFFECT_CATALOG.map((item, idx) => (
              <option key={item.type} value={idx}>
                [{item.category}] {item.name}
              </option>
            ))}
          </select>
        </div>

        {track.effects.length === 0 ? (
          <div className="flex-1 border border-dashed border-[#262d40] rounded-xl flex flex-col items-center justify-center p-8 text-slate-400 text-xs">
            <Plus className="w-6 h-6 mb-2 text-slate-500" />
            No effects on this track yet. Add an effect above or apply a Vocal Preset on the left.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {track.effects.map((fx, idx) => (
              <div
                key={fx.id}
                className={`rounded-xl border p-3 transition ${
                  fx.enabled
                    ? 'bg-[#151a26] border-[#2c354c]'
                    : 'bg-[#0e1118] border-[#1c2130] opacity-60'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleEffect(fx.id)}
                      className={`p-1 rounded ${
                        fx.enabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-[#1d2230] text-slate-500'
                      }`}
                      title="Enable / Bypass"
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs font-bold text-white">{fx.name}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => moveEffect(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => moveEffect(idx, 1)}
                      disabled={idx === track.effects.length - 1}
                      className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => removeEffect(fx.id)}
                      className="p-1 text-slate-400 hover:text-rose-400"
                      title="Remove Effect"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {Object.entries(fx.params).map(([key, val]) => {
                    if (typeof val !== 'number') return null;
                    const range = PARAM_RANGES[key] || { min: 0, max: 1, step: 0.05 };
                    return (
                      <div key={key}>
                        <div className="flex justify-between text-[11px] mb-0.5">
                          <span className="text-slate-400 capitalize">{key}</span>
                          <span className="font-mono-tech text-cyan-300">
                            {val}
                            {range.unit ? ` ${range.unit}` : ''}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={range.min}
                          max={range.max}
                          step={range.step}
                          value={val}
                          onChange={(e) => updateParam(fx.id, key, Number(e.target.value))}
                          className="w-full daw-slider"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
