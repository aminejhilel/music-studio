import React, { useEffect, useRef } from 'react';
import {
  Activity,
  Circle,
  Download,
  FolderOpen,
  Headphones,
  Layers,
  Mic,
  Pause,
  Play,
  Plus,
  Repeat,
  Save,
  Sliders,
  Sparkles,
  Square,
  Volume2,
  Wand2,
} from 'lucide-react';
import { NoteName, ScaleType, StudioProject, StudioView } from '../types/studio';
import { NOTE_NAMES, SCALE_LABELS } from '../utils/musicTheory';
import { studioEngine } from '../audio/StudioAudioEngine';

interface TransportBarProps {
  project: StudioProject;
  activeView: StudioView;
  onSelectView: (v: StudioView) => void;
  isPlaying: boolean;
  isRecording: boolean;
  isRecordingPaused: boolean;
  micActive: boolean;
  playheadSec: number;
  onPlayToggle: () => void;
  onStop: () => void;
  onRecordToggle: () => void;
  onRecordPauseToggle: () => void;
  onToggleMic: () => void;
  onUpdateProject: (patch: Partial<StudioProject>) => void;
  onSaveProject: () => void;
  onOpenProjectModal: () => void;
  onOpenExportModal: () => void;
  onToggleAssistant: () => void;
  assistantOpen: boolean;
}

function formatTimecode(sec: number): string {
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}

export const TransportBar: React.FC<TransportBarProps> = ({
  project,
  activeView,
  onSelectView,
  isPlaying,
  isRecording,
  isRecordingPaused,
  micActive,
  playheadSec,
  onPlayToggle,
  onStop,
  onRecordToggle,
  onRecordPauseToggle,
  onToggleMic,
  onUpdateProject,
  onSaveProject,
  onOpenProjectModal,
  onOpenExportModal,
  onToggleAssistant,
  assistantOpen,
}) => {
  const spectrumRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const canvas = spectrumRef.current;
      const analyser = studioEngine.masterAnalyser;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = '#090b10';
          ctx.fillRect(0, 0, w, h);

          if (analyser) {
            const bins = new Uint8Array(analyser.frequencyBinCount);
            analyser.getByteFrequencyData(bins);
            const barCount = 32;
            const barW = w / barCount;
            for (let i = 0; i < barCount; i++) {
              const val = bins[i * 2] / 255;
              const barH = Math.max(2, val * h);
              const grad = ctx.createLinearGradient(0, h, 0, 0);
              grad.addColorStop(0, '#06b6d4');
              grad.addColorStop(0.7, '#8b5cf6');
              grad.addColorStop(1, '#f43f5e');
              ctx.fillStyle = grad;
              ctx.fillRect(i * barW + 1, h - barH, barW - 2, barH);
            }
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const navItems: { id: StudioView; label: string; icon: React.ReactNode }[] = [
    { id: 'timeline', label: 'Arrange', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'recitation', label: 'Echo Mic / Quran', icon: <Mic className="w-3.5 h-3.5 text-emerald-400" /> },
    { id: 'moroccan', label: 'Moroccan 🇲🇦', icon: <Sparkles className="w-3.5 h-3.5 text-rose-400" /> },
    { id: 'autotune', label: 'Auto-Tune & Mic', icon: <Wand2 className="w-3.5 h-3.5" /> },
    { id: 'beatmaker', label: 'Beat Maker', icon: <Activity className="w-3.5 h-3.5" /> },
    { id: 'instruments', label: 'Synth & MIDI', icon: <Plus className="w-3.5 h-3.5" /> },
    { id: 'mixer', label: 'Mixer', icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'effects', label: 'FX & Presets', icon: <Headphones className="w-3.5 h-3.5" /> },
    { id: 'library', label: 'Library', icon: <FolderOpen className="w-3.5 h-3.5" /> },
    { id: 'mastering', label: 'Master', icon: <Volume2 className="w-3.5 h-3.5" /> },
  ];

  return (
    <header className="bg-[#0e1118] border-b border-[#23293a] select-none shrink-0">
      {/* Top Row: Brand, Transport, Tempo/Key, Spectrum, Actions */}
      <div className="min-h-14 px-2 sm:px-3 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
        {/* Brand & Project */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-br from-cyan-500 via-violet-500 to-rose-500 flex items-center justify-center shadow-lg shadow-cyan-500/20 shrink-0">
            <Activity className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] sm:text-xs font-bold tracking-wider text-cyan-400">JHILEL STUDIO</span>
              <span className="text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 font-semibold">
                PRO
              </span>
            </div>
            <button
              onClick={onOpenProjectModal}
              className="text-[11px] sm:text-xs text-slate-300 hover:text-white truncate max-w-[140px] sm:max-w-[170px] block text-left"
              title="Manage Projects"
            >
              {project.name} ▾
            </button>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="order-3 lg:order-2 w-full lg:w-auto flex flex-wrap items-center justify-between sm:justify-center gap-1 sm:gap-1.5 bg-[#151a26] border border-[#262d40] rounded-lg px-2 py-1">
          <button
            onClick={onStop}
            className="p-1.5 rounded hover:bg-[#22293a] text-slate-300 hover:text-white transition"
            title="Stop & Return"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>
          <button
            onClick={onPlayToggle}
            className={`p-1.5 rounded transition ${
              isPlaying
                ? 'bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40'
                : 'hover:bg-[#22293a] text-slate-200'
            }`}
            title="Play / Pause (Space)"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          </button>
          <button
            onClick={onRecordToggle}
            className={`p-1.5 rounded flex items-center gap-1 transition ${
              isRecording
                ? 'bg-rose-500/25 text-rose-400 ring-1 ring-rose-500 animate-pulse'
                : 'hover:bg-[#22293a] text-rose-400'
            }`}
            title="Record Vocals to Armed Track"
          >
            <Circle className="w-3.5 h-3.5 fill-current" />
            {isRecording && <span className="text-[10px] font-bold">REC</span>}
          </button>
          {isRecording && (
            <button
              onClick={onRecordPauseToggle}
              className="px-2 py-1 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-300 hover:bg-amber-500/30"
            >
              {isRecordingPaused ? 'Resume' : 'Pause'}
            </button>
          )}

          <div className="hidden sm:block h-5 w-px bg-[#262d40] mx-1" />

          {/* Timecode */}
          <div className="font-mono-tech text-xs sm:text-sm font-semibold text-cyan-300 px-1.5 sm:px-2 min-w-[74px] sm:min-w-[84px] text-center">
            {formatTimecode(playheadSec)}
          </div>

          <div className="hidden sm:block h-5 w-px bg-[#262d40] mx-1" />

          {/* BPM */}
          <div className="flex items-center gap-1 px-1">
            <span className="text-[10px] text-slate-400 font-semibold">BPM</span>
            <input
              type="number"
              min={50}
              max={220}
              value={project.bpm}
              onChange={(e) =>
                onUpdateProject({ bpm: Math.max(50, Math.min(220, Number(e.target.value) || 120)) })
              }
              className="w-12 bg-[#0b0d12] border border-[#2b3347] rounded px-1.5 py-0.5 text-xs font-mono-tech text-amber-300 text-center focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Key & Scale */}
          <select
            value={project.key}
            onChange={(e) => onUpdateProject({ key: e.target.value as NoteName })}
            className="bg-[#0b0d12] border border-[#2b3347] rounded px-1.5 py-0.5 text-xs text-slate-200 focus:outline-none"
            title="Project Musical Key"
          >
            {NOTE_NAMES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <select
            value={project.scale}
            onChange={(e) => onUpdateProject({ scale: e.target.value as ScaleType })}
            className="bg-[#0b0d12] border border-[#2b3347] rounded px-1.5 py-0.5 text-xs text-slate-200 max-w-[115px] focus:outline-none"
            title="Project Musical Scale"
          >
            {Object.entries(SCALE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <button
            onClick={() => onUpdateProject({ metronomeEnabled: !project.metronomeEnabled })}
            className={`px-2 py-1 rounded text-[11px] font-semibold transition ${
              project.metronomeEnabled
                ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                : 'text-slate-400 hover:text-white hover:bg-[#22293a]'
            }`}
            title="Toggle Metronome"
          >
            CLICK
          </button>

          <button
            onClick={() => onUpdateProject({ loopEnabled: !project.loopEnabled })}
            className={`p-1.5 rounded transition ${
              project.loopEnabled
                ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/40'
                : 'text-slate-400 hover:text-white hover:bg-[#22293a]'
            }`}
            title="Toggle Loop"
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Live Spectrum & Right Controls */}
        <div className="order-2 lg:order-3 flex items-center gap-1.5 sm:gap-2">
          <canvas
            ref={spectrumRef}
            width={128}
            height={32}
            className="rounded border border-[#23293a] hidden xl:block"
            title="Real-Time Master Spectrum Analyzer"
          />

          <button
            onClick={onToggleMic}
            className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
              micActive
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-[#171c28] text-slate-300 border border-[#283045] hover:border-cyan-500/50'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{micActive ? 'Mic Live' : 'Enable Mic'}</span>
          </button>

          <button
            onClick={onToggleAssistant}
            className={`px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
              assistantOpen
                ? 'bg-violet-500/25 text-violet-200 border border-violet-500/50'
                : 'bg-[#171c28] text-violet-300 border border-[#283045] hover:border-violet-500/50'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Producer</span>
          </button>

          <button
            onClick={onSaveProject}
            className="p-2 rounded-lg bg-[#171c28] border border-[#283045] text-slate-300 hover:text-white hover:border-cyan-500/50 transition"
            title="Save Project (IndexedDB)"
          >
            <Save className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onOpenExportModal}
            className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-xs font-semibold text-white flex items-center gap-1.5 shadow-lg shadow-cyan-500/20 transition"
            title="Export Song"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export</span>
          </button>
        </div>
      </div>

      {/* Bottom Row: Studio Workspace Navigation Tabs */}
      <nav className="px-2 sm:px-3 py-1.5 bg-[#0b0d12] border-t border-[#1c2130] flex items-center gap-1 overflow-x-auto no-scrollbar">
        {navItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectView(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition ${
                active
                  ? 'bg-[#1b2233] text-cyan-300 border border-cyan-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#141824]'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
