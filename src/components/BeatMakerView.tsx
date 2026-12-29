import React from 'react';
import { Copy, RotateCcw, Volume2 } from 'lucide-react';
import { BeatPattern, DrumVoiceId } from '../types/studio';
import { BEAT_PRESETS, midiToNoteName } from '../utils/musicTheory';
import { studioEngine } from '../audio/StudioAudioEngine';

interface BeatMakerViewProps {
  pattern: BeatPattern;
  bpm: number;
  isPlaying: boolean;
  playheadSec: number;
  onUpdatePattern: (pattern: BeatPattern) => void;
  onUpdateBpm: (bpm: number) => void;
}

const VOICES: { id: DrumVoiceId; label: string; color: string }[] = [
  { id: 'kick', label: 'Kick', color: '#f43f5e' },
  { id: 'snare', label: 'Snare', color: '#f59e0b' },
  { id: 'clap', label: 'Clap', color: '#fb923c' },
  { id: 'hihat', label: 'Closed Hat', color: '#06b6d4' },
  { id: 'openhat', label: 'Open Hat', color: '#22d3ee' },
  { id: 'perc', label: 'Percussion', color: '#10b981' },
  { id: 'bass808', label: '808 Bass', color: '#8b5cf6' },
];

export const BeatMakerView: React.FC<BeatMakerViewProps> = ({
  pattern,
  bpm,
  isPlaying,
  playheadSec,
  onUpdatePattern,
  onUpdateBpm,
}) => {
  const stepDur = 60 / bpm / 4;
  const activeStep = isPlaying ? Math.floor(playheadSec / stepDur) % pattern.stepsCount : -1;

  const toggleStep = (voice: DrumVoiceId, idx: number) => {
    const next = structuredClone(pattern);
    next.steps[voice][idx] = !next.steps[voice][idx];
    if (next.steps[voice][idx]) {
      studioEngine.previewDrum(voice, next.bass808Notes[idx] ?? 36);
    }
    onUpdatePattern(next);
  };

  const shift808Note = (idx: number, delta: number) => {
    const next = structuredClone(pattern);
    next.bass808Notes[idx] = Math.max(24, Math.min(60, (next.bass808Notes[idx] ?? 36) + delta));
    onUpdatePattern(next);
  };

  const duplicateTo32 = () => {
    if (pattern.stepsCount === 32) return;
    const next = structuredClone(pattern);
    next.stepsCount = 32;
    for (const v of VOICES) {
      next.steps[v.id] = [...next.steps[v.id], ...next.steps[v.id]];
      next.velocities[v.id] = [...next.velocities[v.id], ...next.velocities[v.id]];
    }
    next.bass808Notes = [...next.bass808Notes, ...next.bass808Notes];
    onUpdatePattern(next);
  };

  const clearPattern = () => {
    const next = structuredClone(pattern);
    for (const v of VOICES) {
      next.steps[v.id] = Array(next.stepsCount).fill(false);
    }
    onUpdatePattern(next);
  };

  return (
    <div className="h-full overflow-y-auto p-3 sm:p-4 flex flex-col gap-3 sm:gap-4">
      {/* Header Controls */}
      <div className="bg-[#11141c] border border-[#23293a] rounded-xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white">Beat Maker & 808 Step Sequencer</h2>
          <p className="text-xs text-slate-400">
            Pattern: <span className="text-cyan-300 font-medium">{pattern.name}</span> ({pattern.stepsCount} steps)
          </p>
        </div>

        {/* Genre Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          {Object.keys(BEAT_PRESETS).map((genre) => (
            <button
              key={genre}
              onClick={() => onUpdatePattern(structuredClone(BEAT_PRESETS[genre]))}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                pattern.genre === genre
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-[#171c28] text-slate-300 border border-[#262d40] hover:border-slate-500'
              }`}
            >
              {genre}
            </button>
          ))}
        </div>

        {/* Swing, BPM, Duplicate, Clear */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Swing</span>
            <input
              type="range"
              min={0}
              max={0.6}
              step={0.02}
              value={pattern.swing}
              onChange={(e) => onUpdatePattern({ ...pattern, swing: Number(e.target.value) })}
              className="w-20 daw-slider"
            />
            <span className="text-xs font-mono-tech text-cyan-300 w-8">
              {Math.round(pattern.swing * 100)}%
            </span>
          </div>

          <button
            onClick={duplicateTo32}
            disabled={pattern.stepsCount === 32}
            className="px-2.5 py-1.5 rounded bg-[#171c28] border border-[#283045] text-xs text-slate-200 hover:border-cyan-500/50 disabled:opacity-40 flex items-center gap-1"
          >
            <Copy className="w-3.5 h-3.5" /> 2x Pattern
          </button>

          <button
            onClick={clearPattern}
            className="px-2.5 py-1.5 rounded bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 hover:bg-rose-500/25 flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      </div>

      {/* Step Sequencer Matrix */}
      <div className="bg-[#11141c] border border-[#23293a] rounded-xl p-4 overflow-x-auto">
        <div className="min-w-[780px] space-y-2">
          {/* Step Numbers */}
          <div className="flex items-center gap-2 pl-36">
            {Array.from({ length: pattern.stepsCount }).map((_, idx) => (
              <div
                key={idx}
                className={`flex-1 text-center text-[10px] font-mono-tech ${
                  activeStep === idx
                    ? 'text-cyan-400 font-bold'
                    : idx % 4 === 0
                    ? 'text-slate-300'
                    : 'text-slate-600'
                }`}
              >
                {idx + 1}
              </div>
            ))}
          </div>

          {VOICES.map((voice) => (
            <div key={voice.id} className="flex items-center gap-2">
              <button
                onClick={() => studioEngine.previewDrum(voice.id, 36)}
                className="w-34 shrink-0 px-2.5 py-2 rounded-lg bg-[#171c28] border border-[#262d40] hover:border-slate-500 flex items-center justify-between text-xs font-semibold text-slate-200"
              >
                <span className="flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: voice.color }}
                  />
                  {voice.label}
                </span>
                <Volume2 className="w-3 h-3 text-slate-500" />
              </button>

              <div className="flex-1 flex items-center gap-1">
                {pattern.steps[voice.id].slice(0, pattern.stepsCount).map((on, idx) => {
                  const isBeatGroup = Math.floor(idx / 4) % 2 === 0;
                  const isPlayhead = activeStep === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => toggleStep(voice.id, idx)}
                      style={{
                        backgroundColor: on ? voice.color : isBeatGroup ? '#171c28' : '#121620',
                        boxShadow: isPlayhead ? '0 0 0 2px #22d3ee' : undefined,
                      }}
                      className={`flex-1 h-9 rounded transition ${
                        on ? 'opacity-95 shadow-sm' : 'hover:bg-[#22293a] border border-[#23293a]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          ))}

          {/* 808 Pitch Row */}
          <div className="flex items-center gap-2 pt-2 border-t border-[#1e2433]">
            <div className="w-34 shrink-0 text-[11px] font-semibold text-violet-300 pl-2">
              808 Note Pitch
            </div>
            <div className="flex-1 flex items-center gap-1">
              {pattern.bass808Notes.slice(0, pattern.stepsCount).map((midi, idx) => (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center bg-[#090b10] border border-[#23293a] rounded py-0.5"
                >
                  <button
                    onClick={() => shift808Note(idx, 1)}
                    className="text-[9px] text-slate-400 hover:text-white leading-none"
                  >
                    ▲
                  </button>
                  <span className="text-[10px] font-mono-tech text-violet-300">
                    {midiToNoteName(midi)}
                  </span>
                  <button
                    onClick={() => shift808Note(idx, -1)}
                    className="text-[9px] text-slate-400 hover:text-white leading-none"
                  >
                    ▼
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
