import React, { useEffect, useRef } from 'react';
import {
  BookOpen,
  Circle,
  Download,
  Headphones,
  Mic,
  MicOff,
  Play,
  Power,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { AudioClip, EffectInstance, Track } from '../types/studio';
import { MicSettings, studioEngine } from '../audio/StudioAudioEngine';
import { encodeWavBlob } from '../audio/exportEngine';

interface QuranRecitationBoothProps {
  track: Track;
  micActive: boolean;
  micSettings: MicSettings;
  devices: MediaDeviceInfo[];
  inputMeter: { rms: number; peak: number };
  isRecording: boolean;
  isRecordingPaused: boolean;
  buffers: Map<string, AudioBuffer>;
  onToggleMic: () => void;
  onUpdateMicSettings: (patch: Partial<MicSettings>) => void;
  onRecordToggle: () => void;
  onRecordPauseToggle: () => void;
  onUpdateTrack: (trackId: string, patch: Partial<Track>) => void;
  onDisableAutoTuneForRecitation: () => void;
}

interface RecitationPreset {
  id: string;
  name: string;
  subtitle: string;
  echo: { enabled: boolean; time: number; feedback: number; mix: number; tone: number };
  reverb: { enabled: boolean; decay: number; mix: number; damping: number };
  gate: { enabled: boolean; thresholdDb: number };
}

const RECITATION_PRESETS: RecitationPreset[] = [
  {
    id: 'masjid-hall',
    name: 'Masjid Hall Echo',
    subtitle: 'Spacious mosque acoustics with warm, gentle echo',
    echo: { enabled: true, time: 0.42, feedback: 0.36, mix: 0.28, tone: 2200 },
    reverb: { enabled: true, decay: 2.8, mix: 0.34, damping: 0.4 },
    gate: { enabled: true, thresholdDb: -50 },
  },
  {
    id: 'haramain-grand',
    name: 'Grand Haramain Echo',
    subtitle: 'Deep, majestic reverberation & long trailing echo',
    echo: { enabled: true, time: 0.55, feedback: 0.46, mix: 0.34, tone: 2000 },
    reverb: { enabled: true, decay: 3.8, mix: 0.44, damping: 0.35 },
    gate: { enabled: true, thresholdDb: -52 },
  },
  {
    id: 'warm-studio',
    name: 'Warm Studio Recitation',
    subtitle: 'Intimate, crystal-clear Tajweed focus with subtle echo',
    echo: { enabled: true, time: 0.28, feedback: 0.24, mix: 0.16, tone: 2600 },
    reverb: { enabled: true, decay: 1.4, mix: 0.18, damping: 0.45 },
    gate: { enabled: true, thresholdDb: -48 },
  },
  {
    id: 'clear-dry',
    name: 'Pure Clear Mic (No Echo)',
    subtitle: 'Clean natural voice for practice & Hifz revision',
    echo: { enabled: false, time: 0.3, feedback: 0.2, mix: 0.0, tone: 2500 },
    reverb: { enabled: false, decay: 1.0, mix: 0.0, damping: 0.5 },
    gate: { enabled: true, thresholdDb: -50 },
  },
];

export const QuranRecitationBooth: React.FC<QuranRecitationBoothProps> = ({
  track,
  micActive,
  micSettings,
  devices,
  inputMeter,
  isRecording,
  isRecordingPaused,
  buffers,
  onToggleMic,
  onUpdateMicSettings,
  onRecordToggle,
  onRecordPauseToggle,
  onUpdateTrack,
  onDisableAutoTuneForRecitation,
}) => {
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const meterHistoryRef = useRef<number[]>([]);
  const previewSrcRef = useRef<AudioBufferSourceNode | null>(null);

  // Extract or provide defaults for Echo, Reverb, and Noise Gate from track.effects
  const echoFx = track.effects.find((e) => e.type === 'echo' || e.type === 'delay');
  const reverbFx = track.effects.find((e) => e.type === 'reverb');
  const gateFx = track.effects.find((e) => e.type === 'noiseGate');

  const echoEnabled = echoFx ? echoFx.enabled : false;
  const echoTime = Number(echoFx?.params.time ?? 0.42);
  const echoFeedback = Number(echoFx?.params.feedback ?? 0.36);
  const echoMix = Number(echoFx?.params.mix ?? 0.28);
  const echoTone = Number(echoFx?.params.tone ?? 2200);

  const reverbEnabled = reverbFx ? reverbFx.enabled : false;
  const reverbDecay = Number(reverbFx?.params.decay ?? 2.6);
  const reverbMix = Number(reverbFx?.params.mix ?? 0.3);

  const gateEnabled = gateFx ? gateFx.enabled : false;
  const gateThreshold = Number(gateFx?.params.thresholdDb ?? -50);

  // Live waveform strip
  useEffect(() => {
    meterHistoryRef.current.push(micActive ? inputMeter.peak : 0);
    if (meterHistoryRef.current.length > 90) meterHistoryRef.current.shift();

    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 0, w, h);

    const pts = meterHistoryRef.current;
    const barW = w / 90;
    for (let i = 0; i < pts.length; i++) {
      const val = Math.min(1, pts[i]);
      const barH = Math.max(2, val * (h - 8));
      ctx.fillStyle = val > 0.9 ? '#f43f5e' : val > 0.6 ? '#f59e0b' : '#10b981';
      ctx.fillRect(i * barW + 1, (h - barH) / 2, Math.max(2, barW - 2), barH);
    }
  }, [inputMeter, micActive]);

  const upsertEffect = (
    type: 'echo' | 'reverb' | 'noiseGate',
    name: string,
    enabled: boolean,
    params: Record<string, number>
  ) => {
    const existingIdx = track.effects.findIndex(
      (e) => e.type === type || (type === 'echo' && e.type === 'delay')
    );
    let nextEffects: EffectInstance[];
    if (existingIdx >= 0) {
      nextEffects = track.effects.map((e, i) =>
        i === existingIdx ? { ...e, enabled, params: { ...e.params, ...params } } : e
      );
    } else {
      nextEffects = [
        ...track.effects,
        {
          id: `fx-${type}-${Date.now()}`,
          type,
          name,
          enabled,
          params,
        },
      ];
    }
    onUpdateTrack(track.id, { effects: nextEffects });
  };

  const applyPreset = (preset: RecitationPreset) => {
    // Keep any unrelated effects, replace/update gate, echo, reverb
    const filtered = track.effects.filter(
      (e) =>
        e.type !== 'echo' &&
        e.type !== 'delay' &&
        e.type !== 'reverb' &&
        e.type !== 'noiseGate'
    );
    const nextEffects: EffectInstance[] = [
      ...filtered,
      {
        id: `fx-gate-${Date.now()}`,
        type: 'noiseGate',
        name: 'Noise Gate',
        enabled: preset.gate.enabled,
        params: { thresholdDb: preset.gate.thresholdDb, attackMs: 4, releaseMs: 110 },
      },
      {
        id: `fx-echo-${Date.now()}`,
        type: 'echo',
        name: 'Recitation Echo',
        enabled: preset.echo.enabled,
        params: {
          time: preset.echo.time,
          feedback: preset.echo.feedback,
          mix: preset.echo.mix,
          tone: preset.echo.tone,
        },
      },
      {
        id: `fx-rev-${Date.now()}`,
        type: 'reverb',
        name: 'Hall Reverb',
        enabled: preset.reverb.enabled,
        params: {
          decay: preset.reverb.decay,
          mix: preset.reverb.mix,
          damping: preset.reverb.damping,
        },
      },
    ];
    onDisableAutoTuneForRecitation();
    onUpdateTrack(track.id, { effects: nextEffects });
  };

  const handlePlayClip = async (clip: AudioClip) => {
    try {
      previewSrcRef.current?.stop();
    } catch {}
    const buf = buffers.get(clip.bufferId);
    if (buf) {
      previewSrcRef.current = await studioEngine.previewBuffer(buf);
    }
  };

  const handleDownloadClip = (clip: AudioClip) => {
    const buf = buffers.get(clip.bufferId);
    if (!buf) return;
    const blob = encodeWavBlob(buf, 16);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${clip.name.replace(/[^a-z0-9-_]/gi, '_')}.wav`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const peakPct = Math.min(100, Math.round(inputMeter.peak * 100));

  return (
    <div className="h-full overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[#090b10]">
      {/* Left: Microphone Booth & Recording */}
      <div className="lg:col-span-5 bg-[#11141c] border border-emerald-500/25 rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Quran & Vocal Echo Booth</h2>
              <p className="text-[11px] text-slate-400">
                Natural voice mic + live Echo & Hall Reverb
              </p>
            </div>
          </div>
          {track.autoTune.enabled && (
            <button
              onClick={onDisableAutoTuneForRecitation}
              className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/25"
              title="Turn off Auto-Tune for natural Quran recitation"
            >
              Turn Off Auto-Tune
            </button>
          )}
        </div>

        {/* Big Mic & Record Controls */}
        <div className="bg-[#090b10] border border-[#23293a] rounded-xl p-4 flex flex-col items-center gap-3">
          <button
            onClick={onToggleMic}
            className={`w-20 h-20 rounded-full flex items-center justify-center transition shadow-lg ${
              micActive
                ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/30 ring-4 ring-emerald-500/25'
                : 'bg-[#171c28] text-slate-300 border border-[#2d364d] hover:border-emerald-500/50 hover:text-white'
            }`}
            title={micActive ? 'Turn Off Microphone' : 'Turn On Microphone'}
          >
            {micActive ? <Mic className="w-8 h-8" /> : <MicOff className="w-8 h-8" />}
          </button>

          <div className="text-xs font-semibold text-slate-200">
            {micActive ? 'Microphone is LIVE' : 'Click the Microphone to Start'}
          </div>

          <div className="flex items-center gap-2 w-full">
            <button
              onClick={onRecordToggle}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${
                isRecording
                  ? 'bg-rose-500 text-white animate-pulse'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30'
              }`}
            >
              <Circle className="w-3.5 h-3.5 fill-current" />
              {isRecording ? 'Stop & Save Recitation' : 'Record Recitation'}
            </button>

            {isRecording && (
              <button
                onClick={onRecordPauseToggle}
                className="px-3 py-2.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-bold"
              >
                {isRecordingPaused ? 'Resume' : 'Pause'}
              </button>
            )}
          </div>
        </div>

        {/* Live Waveform & Input Meter */}
        <div className="bg-[#090b10] border border-[#23293a] rounded-xl p-3 space-y-2">
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-400">Live Voice Signal</span>
            <span className="font-mono-tech text-emerald-400">{peakPct}%</span>
          </div>
          <canvas ref={waveCanvasRef} width={420} height={56} className="w-full h-14 rounded" />
        </div>

        {/* Mic Device, Gain & Monitoring */}
        <div className="space-y-3">
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">Microphone Device</label>
            <select
              value={micSettings.deviceId}
              onChange={(e) => onUpdateMicSettings({ deviceId: e.target.value })}
              className="w-full bg-[#090b10] border border-[#283045] rounded-lg px-2.5 py-2 text-xs text-white"
            >
              <option value="">Default System Microphone</option>
              {devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Mic (${d.deviceId.slice(0, 8)})`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Mic Volume / Gain</span>
              <span className="font-mono-tech text-emerald-300">
                {Math.round(micSettings.inputGain * 100)}%
              </span>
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

          <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer pt-1">
            <span className="flex items-center gap-2">
              <Headphones className="w-4 h-4 text-emerald-400" />
              Hear Myself Live (Headphones)
            </span>
            <input
              type="checkbox"
              checked={micSettings.monitoring}
              onChange={(e) => onUpdateMicSettings({ monitoring: e.target.checked })}
              className="accent-emerald-500 w-4 h-4"
            />
          </label>
        </div>
      </div>

      {/* Right: Echo Presets, Echo Controls, Reverb & Recordings */}
      <div className="lg:col-span-7 flex flex-col gap-4">
        {/* Quick Recitation Echo Presets */}
        <div className="bg-[#11141c] border border-[#23293a] rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">One-Click Recitation Echo Presets</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {RECITATION_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => applyPreset(p)}
                className="p-3 rounded-xl bg-[#151a26] border border-[#262d40] hover:border-emerald-500/50 text-left transition group"
              >
                <div className="text-xs font-bold text-white group-hover:text-emerald-300">
                  {p.name}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">{p.subtitle}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Direct Echo & Reverb Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Echo Box */}
          <div className="bg-[#11141c] border border-[#23293a] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-cyan-300">Echo Controls</span>
              <button
                onClick={() =>
                  upsertEffect('echo', 'Recitation Echo', !echoEnabled, {
                    time: echoTime,
                    feedback: echoFeedback,
                    mix: echoMix,
                    tone: echoTone,
                  })
                }
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 ${
                  echoEnabled
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-[#1a2030] text-slate-400'
                }`}
              >
                <Power className="w-3 h-3" /> {echoEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Echo Level (Mix)</span>
                <span className="font-mono-tech text-cyan-300">{Math.round(echoMix * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.85}
                step={0.02}
                value={echoMix}
                onChange={(e) =>
                  upsertEffect('echo', 'Recitation Echo', true, {
                    time: echoTime,
                    feedback: echoFeedback,
                    mix: Number(e.target.value),
                    tone: echoTone,
                  })
                }
                className="w-full daw-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Echo Delay Time</span>
                <span className="font-mono-tech text-cyan-300">{echoTime.toFixed(2)} s</span>
              </div>
              <input
                type="range"
                min={0.08}
                max={1.0}
                step={0.02}
                value={echoTime}
                onChange={(e) =>
                  upsertEffect('echo', 'Recitation Echo', true, {
                    time: Number(e.target.value),
                    feedback: echoFeedback,
                    mix: echoMix,
                    tone: echoTone,
                  })
                }
                className="w-full daw-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Echo Repeats (Feedback)</span>
                <span className="font-mono-tech text-cyan-300">
                  {Math.round(echoFeedback * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.8}
                step={0.02}
                value={echoFeedback}
                onChange={(e) =>
                  upsertEffect('echo', 'Recitation Echo', true, {
                    time: echoTime,
                    feedback: Number(e.target.value),
                    mix: echoMix,
                    tone: echoTone,
                  })
                }
                className="w-full daw-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Echo Warmth (Tone)</span>
                <span className="font-mono-tech text-cyan-300">{echoTone} Hz</span>
              </div>
              <input
                type="range"
                min={600}
                max={6000}
                step={100}
                value={echoTone}
                onChange={(e) =>
                  upsertEffect('echo', 'Recitation Echo', true, {
                    time: echoTime,
                    feedback: echoFeedback,
                    mix: echoMix,
                    tone: Number(e.target.value),
                  })
                }
                className="w-full daw-slider"
              />
            </div>
          </div>

          {/* Hall Reverb & Noise Gate Box */}
          <div className="bg-[#11141c] border border-[#23293a] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-violet-300">Masjid Reverb & Clarity</span>
              <button
                onClick={() =>
                  upsertEffect('reverb', 'Hall Reverb', !reverbEnabled, {
                    decay: reverbDecay,
                    mix: reverbMix,
                    damping: 0.38,
                  })
                }
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 ${
                  reverbEnabled
                    ? 'bg-violet-500/20 text-violet-300 border border-violet-500/40'
                    : 'bg-[#1a2030] text-slate-400'
                }`}
              >
                <Power className="w-3 h-3" /> {reverbEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Hall Reverb Mix</span>
                <span className="font-mono-tech text-violet-300">
                  {Math.round(reverbMix * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.75}
                step={0.02}
                value={reverbMix}
                onChange={(e) =>
                  upsertEffect('reverb', 'Hall Reverb', true, {
                    decay: reverbDecay,
                    mix: Number(e.target.value),
                    damping: 0.38,
                  })
                }
                className="w-full daw-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Hall Size (Decay)</span>
                <span className="font-mono-tech text-violet-300">{reverbDecay.toFixed(1)} s</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={4.5}
                step={0.1}
                value={reverbDecay}
                onChange={(e) =>
                  upsertEffect('reverb', 'Hall Reverb', true, {
                    decay: Number(e.target.value),
                    mix: reverbMix,
                    damping: 0.38,
                  })
                }
                className="w-full daw-slider"
              />
            </div>

            <div className="pt-2 border-t border-[#1e2433]">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-slate-300">Background Noise Gate</span>
                <button
                  onClick={() =>
                    upsertEffect('noiseGate', 'Noise Gate', !gateEnabled, {
                      thresholdDb: gateThreshold,
                      attackMs: 4,
                      releaseMs: 110,
                    })
                  }
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    gateEnabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-[#1a2030] text-slate-500'
                  }`}
                >
                  {gateEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <input
                type="range"
                min={-75}
                max={-25}
                step={1}
                value={gateThreshold}
                onChange={(e) =>
                  upsertEffect('noiseGate', 'Noise Gate', true, {
                    thresholdDb: Number(e.target.value),
                    attackMs: 4,
                    releaseMs: 110,
                  })
                }
                className="w-full daw-slider"
              />
            </div>
          </div>
        </div>

        {/* Recorded Recitations List */}
        <div className="bg-[#11141c] border border-[#23293a] rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-emerald-400" />
              Your Recorded Recitations ({track.clips.length})
            </span>
            <button
              onClick={() => {
                try {
                  previewSrcRef.current?.stop();
                } catch {}
              }}
              className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1"
            >
              <Square className="w-3 h-3" /> Stop Playback
            </button>
          </div>

          {track.clips.length === 0 ? (
            <div className="text-xs text-slate-500 py-4 text-center">
              No recordings yet. Click <strong>Record Recitation</strong> above to record your voice with Echo.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {track.clips.map((clip) => (
                <div
                  key={clip.id}
                  className="bg-[#090b10] border border-[#23293a] rounded-lg px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-semibold text-white">{clip.name}</div>
                    <div className="text-[10px] font-mono-tech text-slate-400">
                      {clip.duration.toFixed(1)}s
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handlePlayClip(clip)}
                      className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 text-xs font-semibold flex items-center gap-1 hover:bg-emerald-500/30"
                    >
                      <Play className="w-3 h-3" /> Play
                    </button>
                    <button
                      onClick={() => handleDownloadClip(clip)}
                      className="px-2.5 py-1 rounded bg-[#171c28] text-slate-200 text-xs flex items-center gap-1 hover:text-white"
                    >
                      <Download className="w-3 h-3" /> WAV
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
