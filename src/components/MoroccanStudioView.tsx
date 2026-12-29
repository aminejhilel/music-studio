import React, { useState } from 'react';
import {
  Disc3,
  Flame,
  Music2,
  PenTool,
  Power,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  MaqamId,
  MoroccanPercVoice,
  MoroccanStudioConfig,
  NoteName,
  StudioProject,
} from '../types/studio';
import {
  DarijaScript,
  DarijaStyle,
  MAQAMAT,
  MOROCCAN_BATTERIE_GROOVES,
  MOROCCAN_FUSION_RECIPES,
  MOROCCAN_GENRES,
  MOROCCAN_INSTRUMENTS_INFO,
  MOROCCAN_PRESETS,
  MOROCCAN_RHYTHMS,
  MoroccanPresetDefinition,
  generateDarijaLyrics,
  maqamDegreeToHz,
} from '../utils/moroccanMusic';
import { studioEngine } from '../audio/StudioAudioEngine';

interface MoroccanStudioViewProps {
  project: StudioProject;
  config: MoroccanStudioConfig;
  isPlaying: boolean;
  playheadSec: number;
  onUpdateConfig: (patch: Partial<MoroccanStudioConfig>) => void;
  onApplyMoroccanPreset: (preset: MoroccanPresetDefinition, beatGenreOverride?: string) => void;
  onUpdateBpm: (bpm: number) => void;
  onUpdateSwing: (swing: number) => void;
}

const TRADITIONAL_PERC_LABELS: {
  id: MoroccanPercVoice;
  label: string;
  arabic: string;
  color: string;
}[] = [
  { id: 'bendir', label: 'Bendir', arabic: 'البندير', color: '#10b981' },
  { id: 'darbukaLow', label: 'Darbuka (Doum)', arabic: 'الدربوكة', color: '#f59e0b' },
  { id: 'darbukaHigh', label: 'Darbuka (Tek)', arabic: 'تك', color: '#fbbf24' },
  { id: 'taarija', label: "Ta'arija", arabic: 'التعريجة', color: '#06b6d4' },
  { id: 'qraqeb', label: 'Qraqeb', arabic: 'القراقب', color: '#f43f5e' },
  { id: 'handclap', label: 'Handclap / Tbal', arabic: 'تصفيق', color: '#8b5cf6' },
];

const BATTERIE_LABELS: {
  id: MoroccanPercVoice;
  label: string;
  arabic: string;
  color: string;
}[] = [
  { id: 'batterieKick', label: 'Batterie Kick', arabic: 'كيك', color: '#ef4444' },
  { id: 'batterieSnare', label: 'Batterie Snare', arabic: 'سنير', color: '#f97316' },
  { id: 'batterieHihat', label: 'Hi-Hat (Closed)', arabic: 'هاي هات', color: '#06b6d4' },
  { id: 'batterieOpenHat', label: 'Hi-Hat (Open)', arabic: 'أوبن هات', color: '#38bdf8' },
  { id: 'batterieTom', label: 'Batterie Tom', arabic: 'توم', color: '#a855f7' },
  { id: 'batterieCrash', label: 'Crash Cymbal', arabic: 'كراش', color: '#eab308' },
];

const EMPTY_ROW = Array(16).fill(false);

export const MoroccanStudioView: React.FC<MoroccanStudioViewProps> = ({
  project,
  config,
  isPlaying,
  playheadSec,
  onUpdateConfig,
  onApplyMoroccanPreset,
  onUpdateBpm,
  onUpdateSwing,
}) => {
  const [subTab, setSubTab] = useState<'presets' | 'maqam' | 'rhythm' | 'lyrics'>('presets');
  const [lyricsStyle, setLyricsStyle] = useState<DarijaStyle>('rap');
  const [lyricsScript, setLyricsScript] = useState<DarijaScript>('arabic');
  const [lyricsTopic, setLyricsTopic] = useState('النجاح و طريق الحلم');
  const [generatedLyrics, setGeneratedLyrics] = useState(() =>
    generateDarijaLyrics('rap', 'arabic', 'النجاح و طريق الحلم')
  );

  const stepDur = 60 / project.bpm / 4;
  const activeStep = isPlaying ? Math.floor(playheadSec / stepDur) % 16 : -1;
  const currentMaqam = MAQAMAT[config.maqam];

  const togglePercStep = (voice: MoroccanPercVoice, idx: number) => {
    const next = structuredClone(config.percSteps);
    if (!next[voice]) next[voice] = [...EMPTY_ROW];
    next[voice][idx] = !next[voice][idx];
    if (next[voice][idx]) studioEngine.previewMoroccanPerc(voice);
    onUpdateConfig({ percSteps: next, enabled: true });
  };

  const applyBatterieGroove = (grooveKey: keyof typeof MOROCCAN_BATTERIE_GROOVES | 'clear') => {
    const next = structuredClone(config.percSteps);
    const batterieVoices: MoroccanPercVoice[] = [
      'batterieKick',
      'batterieSnare',
      'batterieHihat',
      'batterieOpenHat',
      'batterieTom',
      'batterieCrash',
    ];
    if (grooveKey === 'clear') {
      for (const bv of batterieVoices) next[bv] = [...EMPTY_ROW];
    } else {
      const groove = MOROCCAN_BATTERIE_GROOVES[grooveKey];
      for (const bv of batterieVoices) {
        next[bv] = groove[bv] ? [...groove[bv]!] : [...EMPTY_ROW];
      }
    }
    onUpdateConfig({ percSteps: next, enabled: true });
  };

  return (
    <div className="h-full overflow-y-auto p-4 flex flex-col gap-4 bg-[#090b10]">
      {/* Top Banner */}
      <div className="bg-[#11141c] border border-emerald-500/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-600 via-emerald-600 to-amber-500 flex items-center justify-center text-lg shadow-lg">
            🇲🇦
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">
              Moroccan Music Production Studio — JHILEL STUDIO
            </h2>
            <p className="text-[11px] text-slate-400">
              {config.genre} • {currentMaqam.name} ({currentMaqam.arabicName}) •{' '}
              {config.microtonalEnabled ? 'Authentic Quarter-Tone' : '12-TET Equal Tempered'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={config.genre}
            onChange={(e) => onUpdateConfig({ genre: e.target.value })}
            className="bg-[#090b10] border border-[#283045] rounded-lg px-2.5 py-1.5 text-xs text-white"
          >
            {MOROCCAN_GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <button
            onClick={() => onUpdateConfig({ enabled: !config.enabled })}
            className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition ${
              config.enabled
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                : 'bg-[#1a2030] text-slate-400 border border-[#283045]'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {config.enabled ? 'MOROCCAN ENGINE ON' : 'ENGINE MUTED'}
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'presets', label: 'Presets & Fusion Engine', icon: <Flame className="w-3.5 h-3.5" /> },
          { id: 'maqam', label: 'Maqam & Microtonal Instruments', icon: <Music2 className="w-3.5 h-3.5" /> },
          { id: 'rhythm', label: 'Moroccan Rhythms & Percussion', icon: <Disc3 className="w-3.5 h-3.5" /> },
          { id: 'lyrics', label: 'Darija Lyrics Assistant', icon: <PenTool className="w-3.5 h-3.5" /> },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
              subTab === t.id
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-[#11141c] text-slate-400 border border-[#23293a] hover:text-white'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PRESETS & FUSION ENGINE */}
      {subTab === 'presets' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-[#11141c] border border-[#23293a] rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white">11 Moroccan Music Creation Presets</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MOROCCAN_PRESETS.map((p) => (
                <div
                  key={p.id}
                  className="bg-[#151a26] border border-[#262d40] hover:border-emerald-500/40 rounded-xl p-3 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-white">{p.name}</span>
                      <span className="text-[10px] font-mono-tech text-amber-300">{p.bpm} BPM</span>
                    </div>
                    <div className="text-[10px] text-emerald-400 mt-0.5">
                      {p.genre} • {MAQAMAT[p.maqam].name} • {p.instrument.toUpperCase()}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{p.description}</p>
                  </div>
                  <button
                    onClick={() => onApplyMoroccanPreset(p)}
                    className="w-full py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
                  >
                    Load Preset into Studio
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#11141c] border border-[#23293a] rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-rose-400" />
              <h3 className="text-sm font-bold text-white">Moroccan-Modern Fusion Engine</h3>
            </div>
            <p className="text-xs text-slate-400">
              Combines authentic Moroccan Maqam & traditional percussion with modern Trap, Drill, Rap, Afrobeat, R&B, or Electronic drums.
            </p>
            <div className="space-y-2">
              {MOROCCAN_FUSION_RECIPES.map((f) => {
                const base = MOROCCAN_PRESETS.find((x) => x.id === f.presetId)!;
                return (
                  <div
                    key={f.id}
                    className="bg-[#151a26] border border-[#262d40] rounded-xl p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{f.title}</div>
                      <div className="text-[11px] text-slate-400">{f.subtitle}</div>
                    </div>
                    <button
                      onClick={() => onApplyMoroccanPreset(base, f.beatGenre)}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-bold shrink-0"
                    >
                      Fuse
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MAQAM & MICROTONAL INSTRUMENTS */}
      {subTab === 'maqam' && (
        <div className="space-y-4">
          <div className="bg-[#11141c] border border-[#23293a] rounded-2xl p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 space-y-3">
              <h3 className="text-sm font-bold text-white">Moroccan & Arabic Maqam Modes</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(Object.keys(MAQAMAT) as MaqamId[]).map((id) => {
                  const m = MAQAMAT[id];
                  const active = config.maqam === id;
                  return (
                    <button
                      key={id}
                      onClick={() => onUpdateConfig({ maqam: id })}
                      className={`p-2.5 rounded-xl border text-left transition ${
                        active
                          ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                          : 'bg-[#151a26] border-[#262d40] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-bold">{m.name}</div>
                      <div className="text-[11px] text-amber-300">{m.arabicName}</div>
                      {m.hasQuarterTones && (
                        <span className="inline-block mt-1 text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300">
                          Quarter-Tone
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-400">{currentMaqam.character}</p>

              <label className="flex items-center justify-between bg-[#090b10] border border-[#23293a] rounded-xl p-3 text-xs text-slate-200 cursor-pointer">
                <span>
                  Authentic Microtonal Quarter-Tone Tuning{' '}
                  <span className="text-slate-400">(vs 12-TET MIDI)</span>
                </span>
                <input
                  type="checkbox"
                  checked={config.microtonalEnabled}
                  onChange={(e) => onUpdateConfig({ microtonalEnabled: e.target.checked })}
                  className="accent-emerald-500 w-4 h-4"
                />
              </label>
            </div>

            <div className="lg:col-span-6 space-y-3">
              <h3 className="text-sm font-bold text-white">Traditional Moroccan Melodic Instruments</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {MOROCCAN_INSTRUMENTS_INFO.slice(0, 7).map((inst) => (
                  <button
                    key={inst.id}
                    onClick={() =>
                      onUpdateConfig({
                        melodicInstrument: inst.id as MoroccanStudioConfig['melodicInstrument'],
                        enabled: true,
                      })
                    }
                    className={`p-2.5 rounded-xl border text-left transition ${
                      config.melodicInstrument === inst.id
                        ? 'bg-amber-500/15 border-amber-500/50 text-white'
                        : 'bg-[#151a26] border-[#262d40] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="text-xs font-bold">{inst.name}</div>
                    <div className="text-[11px] text-amber-300">{inst.arabic}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{inst.role}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive Microtonal Maqam Keyboard */}
          <div className="bg-[#11141c] border border-[#23293a] rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-xs font-bold text-white">
                Playable {currentMaqam.name} Keyboard ({project.key} Root — {config.melodicInstrument.toUpperCase()})
              </span>
              <span className="text-[11px] font-mono-tech text-cyan-300">
                Cents: [{currentMaqam.cents.join(', ')}]
              </span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-7 xl:grid-cols-14 gap-1.5">
              {Array.from({ length: 14 }).map((_, deg) => {
                const hz = maqamDegreeToHz(
                  deg,
                  project.key as NoteName,
                  config.maqam,
                  config.microtonalEnabled,
                  3
                );
                const centsVal = currentMaqam.cents[deg % currentMaqam.cents.length];
                const isQuarter = centsVal % 100 !== 0;
                return (
                  <button
                    key={deg}
                    onPointerDown={() =>
                      studioEngine.previewMoroccanNote(config.melodicInstrument, hz, 0.55)
                    }
                    className={`h-24 rounded-xl border flex flex-col items-center justify-end p-2 transition active:scale-95 ${
                      isQuarter && config.microtonalEnabled
                        ? 'bg-cyan-500/15 border-cyan-500/50 hover:bg-cyan-500/25 text-cyan-200'
                        : 'bg-[#171c28] border-[#283045] hover:bg-[#22293a] text-white'
                    }`}
                  >
                    <span className="text-[10px] font-mono-tech opacity-70">{hz.toFixed(0)}Hz</span>
                    <span className="text-xs font-bold mt-1">Deg {deg + 1}</span>
                    {isQuarter && config.microtonalEnabled && (
                      <span className="text-[9px] text-cyan-300">¼ tone</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MOROCCAN RHYTHMS & PERCUSSION */}
      {subTab === 'rhythm' && (
        <div className="space-y-4">
          <div className="bg-[#11141c] border border-[#23293a] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {Object.values(MOROCCAN_RHYTHMS).map((r) => (
                <button
                  key={r.id}
                  onClick={() => {
                    onUpdateConfig({
                      rhythmId: r.id,
                      percSteps: structuredClone(r.steps),
                      enabled: true,
                    });
                    onUpdateBpm(r.bpm);
                    onUpdateSwing(r.swing);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    config.rhythmId === r.id
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-[#171c28] text-slate-300 border border-[#262d40]'
                  }`}
                >
                  {r.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Intensity</span>
                <input
                  type="range"
                  min={0.2}
                  max={1.2}
                  step={0.05}
                  value={config.rhythmIntensity}
                  onChange={(e) => onUpdateConfig({ rhythmIntensity: Number(e.target.value) })}
                  className="w-24 daw-slider"
                />
                <span className="text-xs font-mono-tech text-emerald-300">
                  {Math.round(config.rhythmIntensity * 100)}%
                </span>
              </div>
            </div>
          </div>

          <div className="bg-[#11141c] border border-[#23293a] rounded-2xl p-4 overflow-x-auto">
            <div className="min-w-[740px] space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 pb-1">
                Traditional Moroccan Percussion
              </div>
              {TRADITIONAL_PERC_LABELS.map((v) => {
                const row = config.percSteps[v.id] || EMPTY_ROW;
                return (
                  <div key={v.id} className="flex items-center gap-2">
                    <button
                      onClick={() => studioEngine.previewMoroccanPerc(v.id)}
                      className="w-44 shrink-0 px-2.5 py-2 rounded-lg bg-[#171c28] border border-[#262d40] hover:border-slate-500 flex items-center justify-between text-xs font-semibold text-white"
                    >
                      <span>
                        {v.label} <span className="text-[10px] text-amber-300">{v.arabic}</span>
                      </span>
                      <Volume2 className="w-3 h-3 text-slate-500" />
                    </button>
                    <div className="flex-1 flex gap-1">
                      {row.map((on, idx) => (
                        <button
                          key={idx}
                          onClick={() => togglePercStep(v.id, idx)}
                          style={{
                            backgroundColor: on ? v.color : idx % 4 === 0 ? '#171c28' : '#121620',
                            boxShadow: activeStep === idx ? '0 0 0 2px #22d3ee' : undefined,
                          }}
                          className={`flex-1 h-9 rounded transition ${
                            on ? 'opacity-95' : 'border border-[#23293a] hover:bg-[#22293a]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* Improved Batterie (Drum Kit) Section */}
              <div className="pt-4 mt-3 border-t border-[#23293a] flex flex-wrap items-center justify-between gap-2 pb-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
                  🥁 Batterie / Studio Drum Kit (Améliorée)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => applyBatterieGroove('chaabiModern')}
                    className="px-2.5 py-1 rounded bg-rose-500/15 border border-rose-500/30 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25"
                  >
                    + Batterie Chaabi
                  </button>
                  <button
                    onClick={() => applyBatterieGroove('trapFusion')}
                    className="px-2.5 py-1 rounded bg-violet-500/15 border border-violet-500/30 text-[11px] font-semibold text-violet-300 hover:bg-violet-500/25"
                  >
                    + Batterie Trap
                  </button>
                  <button
                    onClick={() => applyBatterieGroove('raiClub')}
                    className="px-2.5 py-1 rounded bg-cyan-500/15 border border-cyan-500/30 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/25"
                  >
                    + Batterie Rai / Club
                  </button>
                  <button
                    onClick={() => applyBatterieGroove('clear')}
                    className="px-2.5 py-1 rounded bg-[#1a2030] border border-[#2b3347] text-[11px] text-slate-300 hover:text-white"
                  >
                    Clear Batterie
                  </button>
                </div>
              </div>

              {BATTERIE_LABELS.map((v) => {
                const row = config.percSteps[v.id] || EMPTY_ROW;
                return (
                  <div key={v.id} className="flex items-center gap-2">
                    <button
                      onClick={() => studioEngine.previewMoroccanPerc(v.id)}
                      className="w-44 shrink-0 px-2.5 py-2 rounded-lg bg-[#171c28] border border-[#262d40] hover:border-rose-500/50 flex items-center justify-between text-xs font-semibold text-white"
                    >
                      <span>
                        {v.label} <span className="text-[10px] text-rose-300">{v.arabic}</span>
                      </span>
                      <Volume2 className="w-3 h-3 text-slate-500" />
                    </button>
                    <div className="flex-1 flex gap-1">
                      {row.map((on, idx) => (
                        <button
                          key={idx}
                          onClick={() => togglePercStep(v.id, idx)}
                          style={{
                            backgroundColor: on ? v.color : idx % 4 === 0 ? '#171c28' : '#121620',
                            boxShadow: activeStep === idx ? '0 0 0 2px #22d3ee' : undefined,
                          }}
                          className={`flex-1 h-9 rounded transition ${
                            on ? 'opacity-95' : 'border border-[#23293a] hover:bg-[#22293a]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DARIJA LYRICS ASSISTANT */}
      {subTab === 'lyrics' && (
        <div className="bg-[#11141c] border border-[#23293a] rounded-2xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 space-y-3">
            <h3 className="text-sm font-bold text-white">Moroccan Darija Lyrics Assistant</h3>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Style / Genre</label>
              <select
                value={lyricsStyle}
                onChange={(e) => setLyricsStyle(e.target.value as DarijaStyle)}
                className="w-full bg-[#090b10] border border-[#283045] rounded-lg px-2.5 py-2 text-xs text-white"
              >
                <option value="rap">Moroccan Rap / Trap Flow</option>
                <option value="chaabi">Chaabi Marocain</option>
                <option value="rai">Rai Marocain</option>
                <option value="romantic">Romantic Darija</option>
                <option value="sad">Sad / Emotional Darija</option>
                <option value="social">Social Commentary</option>
                <option value="traditional">Traditional Zajal & Malhoun</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Script</label>
              <div className="flex gap-2">
                <button
                  onClick={() => setLyricsScript('arabic')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
                    lyricsScript === 'arabic'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-[#171c28] text-slate-400'
                  }`}
                >
                  العربية (Arabic)
                </button>
                <button
                  onClick={() => setLyricsScript('latin')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
                    lyricsScript === 'latin'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-[#171c28] text-slate-400'
                  }`}
                >
                  Latin (3arbiya)
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Theme / Topic</label>
              <input
                type="text"
                value={lyricsTopic}
                onChange={(e) => setLyricsTopic(e.target.value)}
                className="w-full bg-[#090b10] border border-[#283045] rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>

            <button
              onClick={() =>
                setGeneratedLyrics(generateDarijaLyrics(lyricsStyle, lyricsScript, lyricsTopic))
              }
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
            >
              Generate Authentic Darija Lyrics
            </button>
          </div>

          <div className="lg:col-span-8">
            <textarea
              value={generatedLyrics}
              onChange={(e) => setGeneratedLyrics(e.target.value)}
              dir={lyricsScript === 'arabic' ? 'rtl' : 'ltr'}
              className="w-full h-72 bg-[#090b10] border border-[#23293a] rounded-xl p-4 text-sm text-slate-100 leading-relaxed focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      )}
    </div>
  );
};
