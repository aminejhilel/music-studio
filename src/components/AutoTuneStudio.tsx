import React, { useEffect, useRef } from 'react';
import { Mic, MicOff, Volume2, Wand2, Activity, ShieldAlert } from 'lucide-react';
import {
  AutoTuneConfig,
  AutoTuneStyle,
  NoteName,
  PitchTelemetry,
  ScaleType,
  Track,
} from '../types/studio';
import {
  AUTOTUNE_STYLES,
  NOTE_NAMES,
  SCALE_LABELS,
  isNoteInScale,
} from '../utils/musicTheory';
import { MicSettings } from '../audio/StudioAudioEngine';

interface AutoTuneStudioProps {
  track: Track;
  micActive: boolean;
  micSettings: MicSettings;
  devices: MediaDeviceInfo[];
  telemetry: PitchTelemetry;
  inputMeter: { rms: number; peak: number };
  onToggleMic: () => void;
  onUpdateMicSettings: (patch: Partial<MicSettings>) => void;
  onUpdateAutoTune: (patch: Partial<AutoTuneConfig>) => void;
  onSelectStyle: (style: AutoTuneStyle) => void;
}

export const AutoTuneStudio: React.FC<AutoTuneStudioProps> = ({
  track,
  micActive,
  micSettings,
  devices,
  telemetry,
  inputMeter,
  onToggleMic,
  onUpdateMicSettings,
  onUpdateAutoTune,
  onSelectStyle,
}) => {
  const at = track.autoTune;
  const pitchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pitchHistoryRef = useRef<{ detected: number; target: number }[]>([]);

  useEffect(() => {
    if (telemetry.detectedHz > 0 && telemetry.confidence > 0.5) {
      pitchHistoryRef.current.push({
        detected: telemetry.detectedHz,
        target: telemetry.targetHz || telemetry.detectedHz,
      });
      if (pitchHistoryRef.current.length > 140) {
        pitchHistoryRef.current.shift();
      }
    }

    const canvas = pitchCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = '#1b2131';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      const y = (h / 6) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const pts = pitchHistoryRef.current;
    if (pts.length < 2) return;

    const mapY = (hz: number) => {
      const midi = 69 + 12 * Math.log2(Math.max(65, Math.min(880, hz)) / 440);
      const norm = (midi - 36) / 48; // C2 to C6
      return h - Math.max(0.05, Math.min(0.95, norm)) * h;
    };

    // Detected pitch (amber)
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      const x = (idx / 140) * w;
      const y = mapY(p.detected);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Corrected target pitch (cyan)
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      const x = (idx / 140) * w;
      const y = mapY(p.target);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }, [telemetry]);

  const peakPct = Math.min(100, Math.round(inputMeter.peak * 100));
  const isClipping = inputMeter.peak >= 0.95;

  return (
    <div className="h-full overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left Column: Microphone & Input Configuration */}
      <div className="lg:col-span-4 bg-[#11141c] border border-[#23293a] rounded-xl p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mic className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white">Microphone & Vocal Input</h2>
          </div>
          <button
            onClick={onToggleMic}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
              micActive
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
            }`}
          >
            {micActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {micActive ? 'Stop Mic' : 'Activate Mic'}
          </button>
        </div>

        {/* Device Selector */}
        <div>
          <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Audio Input Device
          </label>
          <select
            value={micSettings.deviceId}
            onChange={(e) => onUpdateMicSettings({ deviceId: e.target.value })}
            className="w-full bg-[#090b10] border border-[#283045] rounded-lg px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="">Default System Microphone</option>
            {devices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `Microphone (${d.deviceId.slice(0, 8)})`}
              </option>
            ))}
          </select>
        </div>

        {/* Live Input Level Meter */}
        <div className="bg-[#090b10] border border-[#23293a] rounded-lg p-3">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-400 font-medium">Live Input Level</span>
            <span className={`font-mono-tech font-bold ${isClipping ? 'text-rose-400' : 'text-emerald-400'}`}>
              {isClipping ? 'CLIPPING!' : `${peakPct}%`}
            </span>
          </div>
          <div className="h-3 bg-[#151a26] rounded-full overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-75 ${
                isClipping
                  ? 'bg-rose-500'
                  : peakPct > 75
                  ? 'bg-amber-400'
                  : 'bg-gradient-to-r from-emerald-500 to-cyan-400'
              }`}
              style={{ width: `${peakPct}%` }}
            />
          </div>
          {isClipping && (
            <div className="flex items-center gap-1.5 text-[11px] text-rose-400 mt-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              Lower Input Gain to prevent digital distortion.
            </div>
          )}
        </div>

        {/* Input Gain */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-300 font-medium">Input Gain / Sensitivity</span>
            <span className="font-mono-tech text-cyan-300">{Math.round(micSettings.inputGain * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={2.5}
            step={0.05}
            value={micSettings.inputGain}
            onChange={(e) => onUpdateMicSettings({ inputGain: Number(e.target.value) })}
            className="w-full daw-slider"
          />
        </div>

        {/* Headphone Monitoring & DSP Pre-processing */}
        <div className="space-y-2 pt-1 border-t border-[#1e2433]">
          <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer py-1">
            <span className="flex items-center gap-2">
              <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
              Headphone Live Monitoring (Auto-Tune Wet)
            </span>
            <input
              type="checkbox"
              checked={micSettings.monitoring}
              onChange={(e) => onUpdateMicSettings({ monitoring: e.target.checked })}
              className="accent-cyan-500 w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer py-1">
            <span>Hardware Noise Reduction</span>
            <input
              type="checkbox"
              checked={micSettings.noiseSuppression}
              onChange={(e) => onUpdateMicSettings({ noiseSuppression: e.target.checked })}
              className="accent-cyan-500 w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer py-1">
            <span>Echo Cancellation</span>
            <input
              type="checkbox"
              checked={micSettings.echoCancellation}
              onChange={(e) => onUpdateMicSettings({ echoCancellation: e.target.checked })}
              className="accent-cyan-500 w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer py-1">
            <span>Auto Gain Control (AGC)</span>
            <input
              type="checkbox"
              checked={micSettings.autoGainControl}
              onChange={(e) => onUpdateMicSettings({ autoGainControl: e.target.checked })}
              className="accent-cyan-500 w-4 h-4"
            />
          </label>
        </div>
      </div>

      {/* Right Column: Real-Time Auto-Tune DSP Engine */}
      <div className="lg:col-span-8 bg-[#11141c] border border-[#23293a] rounded-xl p-4 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-white">
              Real-Time Auto-Tune Engine <span className="text-xs font-normal text-slate-400">({track.name})</span>
            </h2>
          </div>

          <button
            onClick={() => onUpdateAutoTune({ enabled: !at.enabled })}
            className={`px-3 py-1 rounded-full text-xs font-bold transition ${
              at.enabled
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
                : 'bg-[#1a1f2e] text-slate-400 border border-[#2b3347]'
            }`}
          >
            {at.enabled ? 'ENGINE ACTIVE' : 'BYPASSED'}
          </button>
        </div>

        {/* Live Pitch Detection Readout */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#090b10] border border-[#23293a] rounded-lg p-3">
            <div className="text-[10px] text-slate-400 uppercase">Detected Pitch</div>
            <div className="text-xl font-bold font-mono-tech text-amber-400 mt-0.5">
              {telemetry.detectedNote}
            </div>
            <div className="text-[11px] font-mono-tech text-slate-500">
              {telemetry.detectedHz > 0 ? `${telemetry.detectedHz.toFixed(1)} Hz` : 'Waiting for vocal...'}
            </div>
          </div>

          <div className="bg-[#090b10] border border-[#23293a] rounded-lg p-3">
            <div className="text-[10px] text-slate-400 uppercase">Corrected Target</div>
            <div className="text-xl font-bold font-mono-tech text-cyan-400 mt-0.5">
              {telemetry.targetNote}
            </div>
            <div className="text-[11px] font-mono-tech text-slate-500">
              {telemetry.targetHz > 0 ? `${telemetry.targetHz.toFixed(1)} Hz` : '--'}
            </div>
          </div>

          <div className="bg-[#090b10] border border-[#23293a] rounded-lg p-3">
            <div className="text-[10px] text-slate-400 uppercase">Pitch Deviation</div>
            <div className="text-xl font-bold font-mono-tech text-violet-300 mt-0.5">
              {telemetry.centsOff > 0 ? `+${telemetry.centsOff}` : telemetry.centsOff} ct
            </div>
            <div className="text-[11px] text-slate-500">
              Conf: {Math.round(telemetry.confidence * 100)}%
            </div>
          </div>

          <div className="bg-[#090b10] border border-[#23293a] rounded-lg p-3">
            <div className="text-[10px] text-slate-400 uppercase">Stability Score</div>
            <div className="text-xl font-bold font-mono-tech text-emerald-400 mt-0.5">
              {telemetry.stabilityScore}%
            </div>
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              <Activity className="w-3 h-3" /> YIN F0 DSP
            </div>
          </div>
        </div>

        {/* Real-Time Pitch Graph */}
        <div className="bg-[#090b10] border border-[#23293a] rounded-lg p-2">
          <div className="flex items-center justify-between text-[11px] px-1 mb-1">
            <span className="text-slate-400 font-medium">Real-Time Pitch Correction Curve</span>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-amber-400">
                <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> Input
              </span>
              <span className="flex items-center gap-1 text-cyan-400">
                <span className="w-2 h-2 rounded-full bg-cyan-400 inline-block" /> Corrected
              </span>
            </div>
          </div>
          <canvas ref={pitchCanvasRef} width={720} height={120} className="w-full h-28 rounded" />
        </div>

        {/* 6 Auto-Tune Styles */}
        <div>
          <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
            Auto-Tune Style Presets
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(Object.keys(AUTOTUNE_STYLES) as AutoTuneStyle[]).map((styleKey) => {
              const s = AUTOTUNE_STYLES[styleKey];
              const active = at.style === styleKey;
              return (
                <button
                  key={styleKey}
                  onClick={() => onSelectStyle(styleKey)}
                  className={`p-2.5 rounded-lg border text-left transition ${
                    active
                      ? 'bg-cyan-500/15 border-cyan-500/60 text-white'
                      : 'bg-[#151a26] border-[#262d40] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="text-xs font-semibold">{s.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{s.description}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Key, Scale & DSP Parameters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#1e2433]">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Musical Key</label>
                <select
                  value={at.key}
                  onChange={(e) => onUpdateAutoTune({ key: e.target.value as NoteName })}
                  className="w-full bg-[#090b10] border border-[#283045] rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  {NOTE_NAMES.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Scale</label>
                <select
                  value={at.scale}
                  onChange={(e) => onUpdateAutoTune({ scale: e.target.value as ScaleType })}
                  className="w-full bg-[#090b10] border border-[#283045] rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  {Object.entries(SCALE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Active Scale Notes Pills */}
            <div className="flex flex-wrap gap-1">
              {NOTE_NAMES.map((n, idx) => {
                const inScale = isNoteInScale(60 + idx, at.key, at.scale);
                return (
                  <span
                    key={n}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono-tech font-semibold ${
                      inScale
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                        : 'bg-[#0b0d12] text-slate-600 border border-[#1d2230]'
                    }`}
                  >
                    {n}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Retune Speed (0ms = Hard Snap)</span>
                <span className="font-mono-tech text-cyan-300">{at.retuneSpeedMs} ms</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={1}
                value={at.retuneSpeedMs}
                onChange={(e) => onUpdateAutoTune({ retuneSpeedMs: Number(e.target.value) })}
                className="w-full daw-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Correction Strength</span>
                <span className="font-mono-tech text-cyan-300">{Math.round(at.correctionStrength * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={at.correctionStrength}
                onChange={(e) => onUpdateAutoTune({ correctionStrength: Number(e.target.value) })}
                className="w-full daw-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Humanize (Vibrato Retention)</span>
                <span className="font-mono-tech text-cyan-300">{Math.round(at.humanize * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={at.humanize}
                onChange={(e) => onUpdateAutoTune({ humanize: Number(e.target.value) })}
                className="w-full daw-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Formant Shift</span>
                <span className="font-mono-tech text-cyan-300">
                  {at.formantShift > 0 ? `+${at.formantShift}` : at.formantShift} st
                </span>
              </div>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={at.formantShift}
                onChange={(e) => onUpdateAutoTune({ formantShift: Number(e.target.value) })}
                className="w-full daw-slider"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
